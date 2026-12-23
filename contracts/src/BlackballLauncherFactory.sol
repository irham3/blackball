// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {ISemaphore} from "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";
import {LibClone} from "solady/utils/LibClone.sol";

import {BlackballLauncher, Config} from "src/BlackballLauncher.sol";
import {FieldDescriptor, LauncherDataSchema} from "src/flap/IVaultSchemas.sol";
import {LauncherFactoryBase} from "src/flap/LauncherFactoryBase.sol";

/// @title BlackballLauncherFactory
/// @notice Flap Launcher factory (spec "lf-v1"). Launchers are immutable minimal proxies: nobody,
///         the Flap Guardian included, can change the rules of a sale after backers joined it.
contract BlackballLauncherFactory is LauncherFactoryBase {
    address public immutable implementation;

    /// @notice Whether this factory made the contract. Clients and the relayer trust no other sale.
    mapping(address launcher => bool) public isLauncher;
    address[] internal launchers;

    error NotUpgradeable();

    constructor(ISemaphore semaphore_, uint32 minVetoWindow_) {
        implementation = address(new BlackballLauncher(_getHub(), semaphore_, minVetoWindow_));
    }

    function _newLauncher(address creator, bytes calldata data) internal override returns (address launcher) {
        Config memory c = abi.decode(data, (Config));
        launcher = LibClone.clone(msg.value, implementation);
        // The Portal emits `FlapNewLauncherCreated`, so no event is repeated here.
        isLauncher[launcher] = true;
        launchers.push(launcher);
        BlackballLauncher(payable(launcher)).initialize(creator, c);
    }

    /// @notice The most recent sales, newest first, at most `limit` of them.
    function latestLaunchers(uint256 limit) external view returns (address[] memory latest) {
        uint256 count = launchers.length;
        latest = new address[](limit < count ? limit : count);
        for (uint256 i; i < latest.length; ++i) {
            latest[i] = launchers[count - 1 - i];
        }
    }

    function upgradeVaultImplementation(address) external view override onlyGuardian {
        revert NotUpgradeable();
    }

    function launcherDataSchema() external pure override returns (LauncherDataSchema memory schema) {
        schema.description =
            "Ticket sale whose creator tax payouts can be vetoed anonymously by the ticket holders. Mine a salt ending the token address in 7777 before submitting.";
        schema.fields = new FieldDescriptor[](10);
        schema.fields[0] = FieldDescriptor("name", "string", "Token name", 0);
        schema.fields[1] = FieldDescriptor("symbol", "string", "Token symbol", 0);
        schema.fields[2] = FieldDescriptor("meta", "string", "Metadata CID", 0);
        schema.fields[3] = FieldDescriptor("salt", "bytes32", "Vanity salt (address ends in 7777)", 0);
        schema.fields[4] =
            FieldDescriptor("quoteToken", "address", "Token tickets are paid in (0x0 for BNB)", 0);
        schema.fields[5] = FieldDescriptor("ticketPrice", "uint256", "Price of one ticket", 18);
        schema.fields[6] = FieldDescriptor("ticketCount", "uint32", "Number of tickets (2 to 1000)", 0);
        schema.fields[7] = FieldDescriptor("vetoPercent", "uint8", "Percent of tickets needed to veto", 0);
        schema.fields[8] = FieldDescriptor("saleDuration", "uint32", "Sale length in seconds", 0);
        schema.fields[9] = FieldDescriptor("vetoWindow", "uint32", "Veto window in seconds", 0);
    }
}
