# Security

Blackball is a testnet prototype. The contracts have not been audited. Do not use it with real funds.

## Reporting a problem

Use GitHub's private vulnerability reporting on this repository (Security tab, "Report a vulnerability"). If that button is not there, open an issue that asks for a private contact and leave the details out.

## In scope

- `contracts/src/BlackballLauncher.sol` and `BlackballLauncherFactory.sol`
- The web app in `web/src`
- The veto relayer in `web/api/veto.ts`

Flap's contracts in `contracts/src/flap/`, Semaphore and other dependencies should be reported to their maintainers.

Known limits are listed in [THREAT-MODEL.md](THREAT-MODEL.md).
