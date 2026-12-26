// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {ISemaphore} from "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";
import {ISemaphoreGroups} from "@semaphore-protocol/contracts/interfaces/ISemaphoreGroups.sol";
import {SafeCastLib} from "solady/utils/SafeCastLib.sol";
import {SafeTransferLib} from "solady/utils/SafeTransferLib.sol";

import {Distribution, DistributionTarget} from "src/flap/Distribution.sol";
import {IPortal, IPortalTypes} from "src/flap/IPortal.sol";
import {IStrategy} from "src/flap/IStrategy.sol";
import {LaunchExtensionHelper} from "src/flap/LaunchExtensionHelper.sol";
import {LauncherBase} from "src/flap/LauncherBase.sol";
import {LauncherDescription} from "src/flap/LauncherHelper.sol";

/// @dev Portal view missing from Flap's copied interface. `kind` is a `LaunchKind`; `status` is 1 when enabled;
///      the Portal also returns a price, which a sale does not need.
interface ILaunchQuotes {
    function launchQuoteConfig(uint8 kind, address quoteToken) external view returns (uint8 status);
}

/// @notice Payload the creator passes to `Portal.newLauncher(factory, abi.encode(Config))`.
struct Config {
    string name;
    string symbol;
    string meta;
    /// @dev CREATE2 launch salt; the predicted token address must end in 0x7777.
    bytes32 salt;
    /// @dev What tickets, the pool and the trade tax are paid in. Zero is native BNB.
    address quoteToken;
    uint256 ticketPrice;
    uint32 ticketCount;
    /// @dev Share of all tickets that must veto to block a payout, in percent.
    uint8 vetoPercent;
    uint32 saleDuration;
    uint32 vetoWindow;
}

/// @title BlackballLauncher
/// @notice A Flap Pool Launch Launcher whose creator only gets the token's tax revenue if the backers
///         let them. Backers buy fixed-price tickets and register a Semaphore identity with each one.
///         Every payout the creator asks for stays locked for a veto window, during which any ticket
///         can veto it with a zero-knowledge proof that does not say which ticket, or which wallet, it is.
///         A vetoed payout is split between the backers.
contract BlackballLauncher is LauncherBase, IStrategy {
    using SafeTransferLib for address;

    uint256 public constant TOTAL_SUPPLY = 1_000_000 ether;
    /// @notice Half the supply seeds the pool, the other half goes to ticket holders.
    uint256 public constant POOL_TOKEN = TOTAL_SUPPLY / 2;
    uint256 internal constant BACKER_TOKEN = TOTAL_SUPPLY - POOL_TOKEN;
    uint32 public constant MAX_TICKETS = 1000;
    uint8 public constant MIN_VETO_PERCENT = 10;
    uint8 public constant MAX_VETO_PERCENT = 50;
    /// @notice The only Semaphore message this contract counts.
    uint256 public constant VETO = 1;

    struct Payout {
        uint256 amount;
        uint256 deadline;
        uint32 vetoes;
        bool settled;
    }

    address public immutable hub;
    ISemaphore public immutable semaphore;
    /// @notice Shortest veto window a creator may choose on this deployment.
    uint32 public immutable minVetoWindow;

    /// @notice Zero until `initialize`, which makes it the one-shot guard.
    address public creator;
    uint256 public groupId;

    string public name;
    string public symbol;
    string public meta;
    bytes32 public launchSalt;

    /// @notice Zero for native BNB, otherwise an ERC-20 the Portal launches against.
    address public quoteToken;
    uint256 public ticketPrice;
    uint32 public ticketCount;
    uint32 public sold;
    uint32 public vetoesNeeded;
    uint256 public saleDeadline;
    uint32 public vetoWindow;

    bool public launched;
    bool internal launching;
    address public token;
    address public pool;

    mapping(address account => uint32) public tickets;
    /// @dev Kept on chain so clients can rebuild the Semaphore group without an indexer.
    uint256[] internal commitments;
    mapping(address account => bool) public tokensClaimed;

    uint256 public payoutCount;
    mapping(uint256 id => Payout) public payouts;
    mapping(uint256 nullifier => bool) public nullifierUsed;
    mapping(uint256 id => uint256[]) internal spentNullifiers;

    /// @notice Money already promised to the creator or the backers, so it cannot be requested again.
    uint256 public reserved;
    uint256 public creatorOwed;
    /// @notice Cumulative money per ticket from vetoed payouts.
    uint256 public vetoedPerTicket;
    mapping(address account => uint256) public vetoedPaid;

    event TicketBought(address indexed buyer, uint256 identityCommitment, uint32 index);
    event TokensClaimed(address indexed account, uint256 amount);
    event Refunded(address indexed account, uint256 amount);
    event PayoutRequested(uint256 indexed id, uint256 amount, uint256 deadline);
    event Vetoed(uint256 indexed id, uint256 nullifier, uint32 vetoes);
    event PayoutSettled(uint256 indexed id, bool vetoed, uint256 amount);
    event CreatorWithdrew(uint256 amount);
    event VetoShareClaimed(address indexed account, uint256 amount);

    error InvalidConfig();
    error AlreadyInitialized();
    error SaleClosed();
    error WrongPrice();
    error NotCreator();
    error NotLaunched();
    error NothingToClaim();
    error RefundUnavailable();
    error PayoutStillOpen();
    error NothingToRequest();
    error VetoClosed();
    error AlreadySettled();
    error WindowStillOpen();
    error WrongScope();
    error AlreadyVetoed();
    error InvalidProof();
    error UnauthorizedDistribution();

    constructor(address hub_, ISemaphore semaphore_, uint32 minVetoWindow_) {
        if (hub_ == address(0) || address(semaphore_) == address(0)) revert InvalidConfig();
        hub = hub_;
        semaphore = semaphore_;
        minVetoWindow = minVetoWindow_;
        creator = address(this); // the implementation itself can never be initialized
    }

    /// @notice Called once by the factory, which funds the clone with the salt-lock fee at deployment.
    ///         The Launcher pays it itself because the Portal requires the salt locker to be the
    ///         launching contract.
    function initialize(address creator_, Config calldata c) external {
        if (creator != address(0)) revert AlreadyInitialized();
        if (creator_ == address(0)) revert InvalidConfig();
        creator = creator_;
        if (c.salt == bytes32(0) || c.ticketPrice == 0 || c.saleDuration == 0) revert InvalidConfig();
        if (c.ticketCount < 2 || c.ticketCount > MAX_TICKETS) revert InvalidConfig();
        if (c.vetoPercent < MIN_VETO_PERCENT || c.vetoPercent > MAX_VETO_PERCENT) revert InvalidConfig();
        if (c.vetoWindow < minVetoWindow) revert InvalidConfig();

        // Only quotes the Portal launches against, so a sale can never fill up with a worthless token.
        uint8 kind = uint8(IPortalTypes.LaunchKind.DIRECT_V2_POOL_TAX);
        if (ILaunchQuotes(hub).launchQuoteConfig(kind, c.quoteToken) != 1) revert InvalidConfig();

        name = c.name;
        symbol = c.symbol;
        meta = c.meta;
        launchSalt = c.salt;
        quoteToken = c.quoteToken;
        ticketPrice = c.ticketPrice;
        ticketCount = c.ticketCount;
        // Rounded up, so a veto always needs at least the advertised share.
        vetoesNeeded = SafeCastLib.toUint32((uint256(c.ticketCount) * c.vetoPercent + 99) / 100);
        saleDeadline = block.timestamp + c.saleDuration;
        vetoWindow = c.vetoWindow;

        groupId = semaphore.createGroup();
        uint256 fee = IPortal(hub).SALT_LOCK_FEE();
        if (address(this).balance < fee) revert InvalidConfig();
        IPortal(hub).lockSalt{value: fee}(c.salt, kind);
    }

    // ─── Ticket sale ────────────────────────────────────────────────────────

    /// @notice Buy one ticket. The last ticket launches the token in the same transaction.
    ///         Send the price as BNB, or approve it first when the sale is in another token.
    /// @param identityCommitment Semaphore commitment that will carry this ticket's veto.
    function buyTicket(uint256 identityCommitment) external payable {
        if (sold == ticketCount || block.timestamp >= saleDeadline) revert SaleClosed();
        address quote = quoteToken;
        if (msg.value != (quote == address(0) ? ticketPrice : 0)) revert WrongPrice();

        uint32 index = sold++;
        tickets[msg.sender]++;
        commitments.push(identityCommitment);
        emit TicketBought(msg.sender, identityCommitment, index);
        // Semaphore rejects a zero or repeated commitment.
        semaphore.addMember(groupId, identityCommitment);
        if (quote != address(0)) quote.safeTransferFrom(msg.sender, address(this), ticketPrice);

        if (sold == ticketCount) _launch();
    }

    /// @notice Every ticket's identity commitment, in group order.
    function getCommitments() external view returns (uint256[] memory) {
        return commitments;
    }

    /// @notice Get tickets back after a sale that did not fill before its deadline.
    function refund() external {
        if (sold == ticketCount || block.timestamp < saleDeadline) revert RefundUnavailable();
        uint256 amount = tickets[msg.sender] * ticketPrice;
        if (amount == 0) revert NothingToClaim();
        tickets[msg.sender] = 0;
        emit Refunded(msg.sender, amount);
        _payCaller(amount);
    }

    /// @notice Claim the tokens behind the caller's tickets.
    function claimTokens() external {
        if (!launched) revert NotLaunched();
        uint256 count = tickets[msg.sender];
        if (count == 0 || tokensClaimed[msg.sender]) revert NothingToClaim();
        tokensClaimed[msg.sender] = true;
        uint256 amount = count * BACKER_TOKEN / ticketCount;
        emit TokensClaimed(msg.sender, amount);
        token.safeTransfer(msg.sender, amount);
    }

    // ─── Creator payouts and anonymous veto ─────────────────────────────────

    /// @notice Ask for the tax revenue collected so far. Opens the veto window.
    function requestPayout() external returns (uint256 id) {
        if (msg.sender != creator) revert NotCreator();
        if (!launched) revert NotLaunched();
        id = payoutCount;
        if (id != 0 && !payouts[id].settled) revert PayoutStillOpen();
        uint256 amount = _balance() - reserved;
        if (amount == 0) revert NothingToRequest();

        payoutCount = ++id;
        reserved += amount;
        uint256 deadline = block.timestamp + vetoWindow;
        payouts[id] = Payout({amount: amount, deadline: deadline, vetoes: 0, settled: false});
        emit PayoutRequested(id, amount, deadline);
    }

    /// @notice The Semaphore scope of a payout. One ticket can produce one nullifier per scope.
    function scopeOf(uint256 id) public view returns (uint256) {
        return uint256(keccak256(abi.encode(block.chainid, address(this), id)));
    }

    /// @notice Veto an open payout. Anyone may submit the proof, so the backer does not have to send it
    ///         from a wallet that is linked to them.
    function veto(uint256 id, ISemaphore.SemaphoreProof calldata proof) external {
        Payout storage p = payouts[id];
        if (p.settled || block.timestamp >= p.deadline) revert VetoClosed();
        if (proof.scope != scopeOf(id) || proof.message != VETO) revert WrongScope();
        if (nullifierUsed[proof.nullifier]) revert AlreadyVetoed();
        // A shorter proof would point to the last tickets, whose path to the root is shorter.
        uint256 depth = ISemaphoreGroups(address(semaphore)).getMerkleTreeDepth(groupId);
        if (proof.merkleTreeDepth != depth) revert InvalidProof();
        // `verifyProof`, not `validateProof`: the latter is open to anyone, so a copied proof could be
        // spent on Semaphore directly and never be counted here.
        if (!semaphore.verifyProof(groupId, proof)) revert InvalidProof();

        nullifierUsed[proof.nullifier] = true;
        spentNullifiers[id].push(proof.nullifier);
        emit Vetoed(id, proof.nullifier, ++p.vetoes);
    }

    /// @notice Every nullifier spent on a payout. A client checks its own against this list, so the RPC
    ///         node is never asked about a nullifier that is not public yet.
    function getSpentNullifiers(uint256 id) external view returns (uint256[] memory) {
        return spentNullifiers[id];
    }

    /// @notice Close a payout after its window: to the creator, or to the backers if vetoed.
    function settle(uint256 id) external {
        Payout storage p = payouts[id];
        if (id == 0 || id > payoutCount || p.settled) revert AlreadySettled();
        if (block.timestamp < p.deadline) revert WindowStillOpen();
        p.settled = true;

        bool vetoed = p.vetoes >= vetoesNeeded;
        uint256 amount = p.amount;
        if (vetoed) {
            uint256 perTicket = amount / ticketCount;
            vetoedPerTicket += perTicket;
            // Division dust goes back into the next request.
            reserved -= amount % ticketCount;
        } else {
            creatorOwed += amount;
        }
        emit PayoutSettled(id, vetoed, amount);
    }

    function withdrawCreator() external {
        if (msg.sender != creator) revert NotCreator();
        uint256 amount = creatorOwed;
        if (amount == 0) revert NothingToClaim();
        creatorOwed = 0;
        reserved -= amount;
        emit CreatorWithdrew(amount);
        _payCaller(amount);
    }

    /// @notice A backer's unclaimed share of all vetoed payouts.
    function vetoShareOf(address account) public view returns (uint256) {
        return tickets[account] * vetoedPerTicket - vetoedPaid[account];
    }

    function claimVetoShare() external {
        if (!launched) revert NotLaunched();
        uint256 amount = vetoShareOf(msg.sender);
        if (amount == 0) revert NothingToClaim();
        vetoedPaid[msg.sender] += amount;
        reserved -= amount;
        emit VetoShareClaimed(msg.sender, amount);
        _payCaller(amount);
    }

    function _balance() private view returns (uint256) {
        address quote = quoteToken;
        return quote == address(0) ? address(this).balance : quote.balanceOf(address(this));
    }

    function _payCaller(uint256 amount) private {
        address quote = quoteToken;
        if (quote == address(0)) msg.sender.safeTransferETH(amount);
        else quote.safeTransfer(msg.sender, amount);
    }

    /// @notice Tax revenue arrives here. Kept empty so the tax processor's transfer can never fail.
    receive() external payable {}

    // ─── Flap launch ────────────────────────────────────────────────────────

    function _launch() private {
        uint256 raise = ticketPrice * ticketCount;
        Distribution memory dist = Distribution({
            target: DistributionTarget.EXPLICIT,
            strategy: address(this),
            amount: SafeCastLib.toUint128(BACKER_TOKEN),
            configData: ""
        });
        IPortalTypes.CreatorBuyParams memory creatorBuy;

        // The Portal emits its own launch event, so none is repeated here.
        address quote = quoteToken;
        if (quote != address(0)) quote.safeApprove(hub, raise);
        launching = true;
        (, pool) = IPortal(hub).launchTaxTokenV2{value: quote == address(0) ? raise : 0}(
            _buildParams(raise), dist, creatorBuy
        );
        launching = false;
        launched = true;
    }

    /// @inheritdoc IStrategy
    function initializeDistribution(address token_, uint256 amount, bytes calldata, bytes32)
        external
        override
        onlyHub
    {
        if (!launching || token != address(0) || token_ == address(0) || amount != BACKER_TOKEN) {
            revert UnauthorizedDistribution();
        }
        token = token_;
        emit FlapDistributionInitialized(token_, amount);
        token_.safeTransferFrom(msg.sender, address(this), amount);
    }

    function _buildParams(uint256 raise) private view returns (IPortalTypes.CreateTaxTokenParams memory p) {
        p.name = name;
        p.symbol = symbol;
        p.meta = meta;
        p.totalSupply = TOTAL_SUPPLY;
        p.salt = launchSalt;
        p.quoteToken = quoteToken;
        p.poolQuote = raise;
        p.poolToken = POOL_TOKEN;
        p.buyTaxRate = 300;
        p.sellTaxRate = 300;
        p.taxDuration = 365 days;
        p.antiFarmerDuration = 1 days;
        p.feeConfigs = _feeConfigs();
        p.exemptAddrs = new address[](0);
        (p.extensionID, p.extensionData) = LaunchExtensionHelper.encodeCreator(creator);
    }

    /// @dev 80% of the tax comes here in the quote token (the payouts backers can veto), 20% deepens liquidity.
    function _feeConfigs() private view returns (IPortalTypes.FeeConfig[] memory fees) {
        fees = new IPortalTypes.FeeConfig[](2);
        fees[0] = IPortalTypes.FeeConfig({
            feeType: IPortalTypes.FeeSlotType.MARKETING,
            bps: 8000,
            configData: abi.encode(IPortalTypes.FeeConfigMarket({marketingAddress: address(this)}))
        });
        fees[1] =
            IPortalTypes.FeeConfig({feeType: IPortalTypes.FeeSlotType.LP_BPS, bps: 2000, configData: ""});
    }

    function _getHub() internal view override returns (address) {
        return hub;
    }

    function _description() internal view override returns (LauncherDescription memory d) {
        d.name = name;
        d.symbol = symbol;
        d.quoteToken = quoteToken;
        d.targetRaise = ticketPrice * ticketCount;
        d.poolTokenRatio = (POOL_TOKEN * 1e18) / TOTAL_SUPPLY;
        d.titleZh = unicode"匿名否决发射";
        d.titleEn = "Blackball ticket sale";
        d.summaryZh =
            unicode"固定价格门票募资，募满即上线，50% 供应进池，50% 归门票持有人。3% 买卖税中 80% 由本合约托管，发行方每次提取前门票持有人可匿名否决；被否决的金额平分给持有人。募资未满可退款。";
        d.summaryEn =
            "Fixed-price tickets; the last one launches with 50% of supply in the pool and 50% for ticket holders. 80% of the 3% trade tax is held here: ticket holders can anonymously veto each creator payout, and a vetoed payout is split between them. Unfilled sales are refundable.";
    }
}
