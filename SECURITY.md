# Security

Blackball runs on BSC testnet with test money. The contracts have not been audited, so do not use them with real funds. Their source is verified, and the tests run against Flap's deployed Portal.

## Reporting a problem

Use GitHub's private vulnerability reporting on this repository (Security tab, "Report a vulnerability"). If that button is not there, open an issue that asks for a private contact and leave the details out.

## In scope

- `contracts/src/BlackballLauncher.sol` and `BlackballLauncherFactory.sol`
- The web app in `web/src`
- The veto relayer in `web/api/veto.ts`

Flap's contracts in `contracts/src/flap/`, Semaphore and other dependencies should be reported to their maintainers.

Known limits are listed in [THREAT-MODEL.md](THREAT-MODEL.md).
