// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {ISemaphore} from "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";
import {ISemaphoreVerifier} from "@semaphore-protocol/contracts/interfaces/ISemaphoreVerifier.sol";
import {Semaphore} from "@semaphore-protocol/contracts/Semaphore.sol";
import {SemaphoreVerifier} from "@semaphore-protocol/contracts/base/SemaphoreVerifier.sol";
import {Script, console} from "forge-std/Script.sol";
import {SafeCastLib} from "solady/utils/SafeCastLib.sol";

import {BlackballLauncherFactory} from "src/BlackballLauncherFactory.sol";

/// @notice Deploys Semaphore (verifier, PoseidonT3 library, group contract) and the Blackball factory.
///         MIN_VETO_WINDOW is in seconds and defaults to three days; use 600 for a testnet demo.
///         Set DEPLOYER_KEY to sign with a throwaway key, or pass `--account` to use a keystore.
contract Deploy is Script {
    function run() external returns (BlackballLauncherFactory factory) {
        uint32 minVetoWindow = SafeCastLib.toUint32(vm.envOr("MIN_VETO_WINDOW", uint256(3 days)));
        uint256 key = vm.envOr("DEPLOYER_KEY", uint256(0));
        if (key == 0) vm.startBroadcast();
        else vm.startBroadcast(key);
        Semaphore semaphore = new Semaphore(ISemaphoreVerifier(address(new SemaphoreVerifier())));
        factory = new BlackballLauncherFactory(ISemaphore(address(semaphore)), minVetoWindow);
        vm.stopBroadcast();
        console.log("BlackballLauncherFactory", address(factory));
    }
}
