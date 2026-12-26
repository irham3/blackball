// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {ISemaphore} from "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";
import {ISemaphoreVerifier} from "@semaphore-protocol/contracts/interfaces/ISemaphoreVerifier.sol";
import {Semaphore} from "@semaphore-protocol/contracts/Semaphore.sol";
import {SemaphoreVerifier} from "@semaphore-protocol/contracts/base/SemaphoreVerifier.sol";
import {ClonesUpgradeable} from "@openzeppelin-contracts-upgradeable/proxy/ClonesUpgradeable.sol";
import {IERC20} from "@openzeppelin/token/ERC20/IERC20.sol";
import {Test} from "forge-std/Test.sol";

import {BlackballLauncher, Config} from "src/BlackballLauncher.sol";
import {BlackballLauncherFactory} from "src/BlackballLauncherFactory.sol";
import {IPortal} from "src/flap/IPortal.sol";

interface IRouter {
    function swapExactETHForTokensSupportingFeeOnTransferTokens(uint256, address[] calldata, address, uint256)
        external
        payable;
    function swapExactTokensForTokensSupportingFeeOnTransferTokens(
        uint256,
        uint256,
        address[] calldata,
        address,
        uint256
    ) external;
    function swapExactTokensForETHSupportingFeeOnTransferTokens(
        uint256,
        uint256,
        address[] calldata,
        address,
        uint256
    ) external;
}

interface IMintable {
    function mint(address to, uint256 amount) external;
}

interface ITaxToken {
    function taxProcessor() external view returns (address);
}

interface ITaxProcessor {
    function dispatch() external;
    function marketQuoteBalance() external view returns (uint256);
}

/// @notice Runs against the live Flap Pool Launch Portal on BSC testnet, in its live state: our factory is
///         not enabled by Flap. Set BSC_TESTNET_RPC_URL; skipped otherwise.
contract BlackballForkTest is Test {
    IPortal internal constant PORTAL = IPortal(0x000042108465206185A077Edc3F3fd2b49060000);
    address internal constant TOKEN_IMPL = 0x7777c57ff7dc441c1715b2e36fa581c48B782222;
    address internal constant WBNB = 0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd;
    address internal constant ROUTER = 0xc9D63ddCB9549578057EAB6A83a543DdFEE2b8c3;

    /// @dev Test USD the testnet Portal launches against. Anyone can mint it.
    address internal constant USD = 0x190C989D5665a0e404B444b53CAE9AbCfb600157;

    uint32 internal constant TICKETS = 5;
    uint32 internal constant WINDOW = 1 days;

    address internal quote;
    uint256 internal price;
    BlackballLauncherFactory internal factory;
    address internal creator = address(uint160(0xC0DE0001));
    address internal trader = address(uint160(0xC0DE0004));
    address internal relayer = address(uint160(0xC0DE0005));

    function setUp() public {
        string memory rpc = vm.envOr("BSC_TESTNET_RPC_URL", string(""));
        if (bytes(rpc).length == 0) {
            vm.skip(true);
            return;
        }
        vm.createSelectFork(rpc);
        Semaphore semaphore = new Semaphore(ISemaphoreVerifier(address(new SemaphoreVerifier())));
        factory = new BlackballLauncherFactory(ISemaphore(address(semaphore)), 10 minutes);
        vm.deal(creator, 1 ether);
        vm.deal(trader, 1000 ether);
        price = 0.5 ether; // times five tickets: 2.5 BNB, the Portal's launch floor
    }

    function test_backersVetoOnePayoutAndLetTheNextThrough() public {
        _vetoOneThenPassOne();
    }

    function test_sameFlowPaidInTestUsd() public {
        _useUsd();
        _vetoOneThenPassOne();
    }

    function test_saleRejectsATokenThePortalCannotLaunchAgainst() public {
        quote = address(0xdEaD);
        Config memory c = _config();
        uint256 fee = PORTAL.SALT_LOCK_FEE();
        vm.prank(creator);
        vm.expectRevert(BlackballLauncher.InvalidConfig.selector);
        PORTAL.newLauncher{value: fee}(address(factory), abi.encode(c));
    }

    function _useUsd() internal {
        quote = USD;
        price = 300 ether;
        IMintable(USD).mint(trader, 1_000_000 ether);
    }

    function _vetoOneThenPassOne() internal {
        BlackballLauncher launcher = _create();
        uint256[] memory commitments = _buyAll(launcher);

        assertTrue(launcher.launched(), "last ticket launches");
        address token = launcher.token();
        assertEq(uint16(uint160(token)), 0x7777);
        vm.prank(_backer(0));
        launcher.claimTokens();
        assertEq(IERC20(token).balanceOf(_backer(0)), 500_000 ether / TICKETS);

        _earnTax(token);
        uint256 first = _held(address(launcher));
        assertGt(first, 0, "tax reaches the launcher");

        // Payout 1: two of five tickets (40%) veto through a relayer.
        vm.prank(creator);
        launcher.requestPayout();
        ISemaphore.SemaphoreProof memory p0 = _prove(launcher, 0, 1, commitments);
        vm.startPrank(relayer);
        launcher.veto(1, p0);
        vm.expectRevert(BlackballLauncher.AlreadyVetoed.selector);
        launcher.veto(1, p0);
        // The last ticket has a shorter path. The sale only takes it at full depth, like every other vote.
        ISemaphore.SemaphoreProof memory short = _prove(launcher, TICKETS - 1, 1, commitments, true);
        assertLt(short.merkleTreeDepth, p0.merkleTreeDepth);
        vm.expectRevert(BlackballLauncher.InvalidProof.selector);
        launcher.veto(1, short);
        launcher.veto(1, _prove(launcher, TICKETS - 1, 1, commitments));
        vm.stopPrank();
        // What the web app and relayer rely on.
        assertEq(launcher.getSpentNullifiers(1).length, 2);
        assertEq(launcher.getSpentNullifiers(1)[0], p0.nullifier);
        assertTrue(factory.isLauncher(address(launcher)));
        assertFalse(factory.isLauncher(address(this)));
        assertEq(factory.latestLaunchers(20)[0], address(launcher));

        vm.warp(vm.getBlockTimestamp() + WINDOW);
        launcher.settle(1);
        assertEq(launcher.creatorOwed(), 0, "vetoed payout never reaches the creator");
        uint256 before = _held(_backer(2));
        vm.prank(_backer(2));
        launcher.claimVetoShare();
        assertEq(_held(_backer(2)) - before, first / TICKETS);

        // Payout 2: nobody vetoes. A proof for payout 1 does not carry over.
        _earnTax(token);
        vm.prank(creator);
        launcher.requestPayout();
        vm.expectRevert(BlackballLauncher.WrongScope.selector);
        launcher.veto(2, p0);
        (uint256 amount,,,) = launcher.payouts(2);
        vm.warp(vm.getBlockTimestamp() + WINDOW);
        launcher.settle(2);
        uint256 creatorBefore = _held(creator);
        vm.prank(creator);
        launcher.withdrawCreator();
        assertEq(_held(creator) - creatorBefore, amount);
        assertGe(_held(address(launcher)), launcher.reserved(), "solvent");
    }

    function test_unfilledSaleRefunds() public {
        _unfilledSaleRefunds();
    }

    function test_unfilledSaleRefundsTestUsd() public {
        _useUsd();
        _unfilledSaleRefunds();
    }

    function _unfilledSaleRefunds() internal {
        BlackballLauncher launcher = _create();
        _buy(launcher, 0, _commitment(0));
        uint256 before = _held(_backer(0));

        vm.prank(_backer(0));
        vm.expectRevert(BlackballLauncher.RefundUnavailable.selector);
        launcher.refund();

        vm.warp(launcher.saleDeadline());
        vm.prank(_backer(0));
        launcher.refund();
        assertEq(_held(_backer(0)) - before, price);
    }

    // ─── helpers ────────────────────────────────────────────────────────────

    function _held(address account) internal view returns (uint256) {
        return quote == address(0) ? account.balance : IERC20(quote).balanceOf(account);
    }

    function _create() internal returns (BlackballLauncher) {
        Config memory c = _config();
        uint256 fee = PORTAL.SALT_LOCK_FEE();
        vm.prank(creator);
        return BlackballLauncher(payable(PORTAL.newLauncher{value: fee}(address(factory), abi.encode(c))));
    }

    function _config() internal view returns (Config memory) {
        return Config({
            name: "Blackball Test",
            symbol: "BALL",
            meta: "",
            salt: _mineSalt(),
            quoteToken: quote,
            ticketPrice: price,
            ticketCount: TICKETS,
            vetoPercent: 40,
            saleDuration: 1 days,
            vetoWindow: WINDOW
        });
    }

    function _buyAll(BlackballLauncher launcher) internal returns (uint256[] memory commitments) {
        commitments = new uint256[](TICKETS);
        for (uint256 i; i < TICKETS; ++i) {
            commitments[i] = _commitment(i);
            _buy(launcher, i, commitments[i]);
        }
    }

    function _buy(BlackballLauncher launcher, uint256 i, uint256 commitment) internal {
        address backer = _backer(i);
        if (quote == address(0)) {
            vm.deal(backer, price);
            vm.prank(backer);
            launcher.buyTicket{value: price}(commitment);
            return;
        }
        IMintable(quote).mint(backer, price);
        vm.startPrank(backer);
        IERC20(quote).approve(address(launcher), price);
        launcher.buyTicket(commitment);
        vm.stopPrank();
    }

    function _backer(uint256 i) internal pure returns (address) {
        return address(uint160(0xBAC0000 + i));
    }

    function _commitment(uint256 i) internal returns (uint256) {
        string[] memory cmd = new string[](3);
        cmd[0] = "node";
        cmd[1] = "test/prove.mjs";
        cmd[2] = string.concat("secret-", vm.toString(i));
        return abi.decode(vm.ffi(cmd), (uint256));
    }

    function _prove(BlackballLauncher launcher, uint256 i, uint256 id, uint256[] memory commitments)
        internal
        returns (ISemaphore.SemaphoreProof memory)
    {
        return _prove(launcher, i, id, commitments, false);
    }

    function _prove(
        BlackballLauncher launcher,
        uint256 i,
        uint256 id,
        uint256[] memory commitments,
        bool short
    ) internal returns (ISemaphore.SemaphoreProof memory) {
        string memory list = vm.toString(commitments[0]);
        for (uint256 j = 1; j < commitments.length; ++j) {
            list = string.concat(list, ",", vm.toString(commitments[j]));
        }
        string[] memory cmd = new string[](short ? 6 : 5);
        cmd[0] = "node";
        cmd[1] = "test/prove.mjs";
        cmd[2] = string.concat("secret-", vm.toString(i));
        cmd[3] = vm.toString(launcher.scopeOf(id));
        cmd[4] = list;
        if (short) cmd[5] = "short";
        return abi.decode(vm.ffi(cmd), (ISemaphore.SemaphoreProof));
    }

    function _mineSalt() internal view returns (bytes32 salt) {
        for (uint256 i;; ++i) {
            salt = keccak256(abi.encode(address(this), i));
            address predicted =
                ClonesUpgradeable.predictDeterministicAddress(TOKEN_IMPL, salt, address(PORTAL));
            if (uint16(uint160(predicted)) == 0x7777 && predicted.code.length == 0) return salt;
        }
    }

    /// @dev Trades on the live V2 router until the processor holds marketing tax, then dispatches it.
    function _earnTax(address token) internal {
        vm.warp(vm.getBlockTimestamp() + 2 days); // past the anti-farmer window
        address processor = ITaxToken(token).taxProcessor();
        address paidIn = quote == address(0) ? WBNB : quote;
        address[] memory buy = new address[](2);
        (buy[0], buy[1]) = (paidIn, token);
        address[] memory sell = new address[](2);
        (sell[0], sell[1]) = (token, paidIn);

        vm.startPrank(trader);
        IERC20(token).approve(ROUTER, type(uint256).max);
        IERC20(paidIn).approve(ROUTER, type(uint256).max);
        for (uint256 i; i < 40 && ITaxProcessor(processor).marketQuoteBalance() == 0; ++i) {
            if (quote == address(0)) {
                IRouter(ROUTER).swapExactETHForTokensSupportingFeeOnTransferTokens{value: 2 ether}(
                    0, buy, trader, type(uint256).max
                );
                IRouter(ROUTER)
                    .swapExactTokensForETHSupportingFeeOnTransferTokens(
                        IERC20(token).balanceOf(trader), 0, sell, trader, type(uint256).max
                    );
            } else {
                IRouter(ROUTER)
                    .swapExactTokensForTokensSupportingFeeOnTransferTokens(
                        1200 ether, 0, buy, trader, type(uint256).max
                    );
                IRouter(ROUTER)
                    .swapExactTokensForTokensSupportingFeeOnTransferTokens(
                        IERC20(token).balanceOf(trader), 0, sell, trader, type(uint256).max
                    );
            }
        }
        vm.stopPrank();
        ITaxProcessor(processor).dispatch();
    }
}
