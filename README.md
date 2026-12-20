<img src="web/public/brand/lockup-light.svg" alt="Blackball" height="56">

Blackball lets the backers of a Flap token launch block the creator's tax payouts without anyone learning who voted against them.

## The problem

A token creator collects trade tax. Backers who think the money is being misused have two choices: sell, or complain in public under a wallet the creator can see. A public objection can get you left out of the next sale. Blackball gives backers a veto that carries no name.

![The Blackball web app: a timeline of the creator's actions on the left, the headline beside it](docs/screenshot-desktop.png)

## Try it

Open https://blackball-seven.vercel.app and press **Drop my black ball**. Your browser builds a real Semaphore proof for a ticket in a group of ten and checks it. No wallet is needed. Move the slider to add other vetoes, and switch to **What the creator sees** to check that your ticket can no longer be picked out. Press **Try to veto twice** to see the repeated nullifier a contract would refuse.

## How it works

```mermaid
flowchart LR
  B[Backers buy equal tickets] -->|last ticket| F[Flap Pool Launch creates the token]
  F -->|trade tax| L[Launcher contract holds it]
  C[Creator requests a payout] --> L
  B -->|zero-knowledge veto via relayer| L
  L -->|below the line| C
  L -->|line reached| B
```

1. `Portal.newLauncher(factory, config)` creates a sale: ticket price, ticket count, veto share (10 to 50% of tickets), sale length, veto window.
2. `buyTicket(commitment)` takes one ticket and adds its [Semaphore](https://semaphore.pse.dev) identity commitment to the sale's group.
3. The last ticket calls `launchTaxTokenV2` on the [Flap Pool Launch Portal](https://docs.flap.sh/en/flap/v2/developers/pool-launch/build-on-pool-launch): the whole raise and 50% of supply seed the pool, the LP is burned, ticket holders claim the other 50%. An unfilled sale refunds in full.
4. 80% of the 3% buy and sell tax is paid to the Launcher as BNB. `requestPayout()` snapshots it and opens the veto window.
5. `veto(id, proof)` counts one Semaphore proof. Its scope is this payout, so one ticket vetoes each payout once. Anyone can submit it, including the relayer in [`web/api/veto.ts`](web/api/veto.ts).
6. `settle(id)` sends the payout to the creator, or splits it per ticket if vetoed.

The ticket secret comes from a wallet signature over the sale address, so it can be rebuilt on any device. The proof is made in the browser.

## Privacy limits

| Hidden | Public |
|---|---|
| Which ticket, and so which wallet, sent a veto | Who bought tickets and what they paid |
| | How many vetoes each payout has, and the outcome |

The ticket secret is derived from a wallet signature over the sale address, so it can be rebuilt on any device and nothing has to be backed up. The proof is made in the browser.

- The crowd you hide in is the set of ticket holders. With ten tickets it is ten. If every ticket vetoes, nothing is hidden.
- Sending a veto from your ticket wallet identifies you. The relayer avoids that and keeps no logs, but it sees your IP address.
- Your RPC node sees which address your browser asks about, along with your IP. It learns your veto only when the veto is public.
- A creator can buy tickets to raise the number of vetoes needed. That money goes into the pool like anyone else's.
- If the creator never asks for a payout, the tax stays in the contract.
- Wallets whose signatures change between calls (some smart and MPC wallets) cannot rebuild the ticket secret and therefore cannot veto.
- Flap requires about 1,500 USD of BNB in the pool to launch, 2.5 BNB at the Portal's current price. A smaller sale can never finish, and if the BNB price falls during a sale the last ticket can revert until the deadline; refunds still work.
- Not audited. On mainnet Flap has to audit and enable a launcher factory first, so this runs on testnet only.
- The browser downloads Semaphore's proving files from the public `snark-artifacts` CDN.

![A sale in the web app after a blocked payout, on a local fork of BSC testnet](docs/screenshot-sale.jpg)

## What is real and what is not

| Part | State |
|---|---|
| Contracts, including the launch on Flap | Tested on a fork of BSC testnet against Flap's deployed Portal, with real Semaphore proofs |
| Practice round on the website | Real proof and verification in your browser; no chain transaction |
| Full sale through the web app | Run on a local fork of BSC testnet: create, buy, launch, payout request, three relayed vetoes, settle, claim |
| Sales on the website | None yet: the contracts are not deployed to the public testnet |
| Veto relayer | Deployed with the web app, not configured until the contracts are |
| Audit | None |
| Mainnet | Not possible until Flap audits and enables the factory |

## Run it

Needs Foundry, Node 22.18 or later, and git.

```bash
git clone --recurse-submodules https://github.com/irham3/blackball && cd blackball
```

Contracts and fork tests (they run against the real Portal on BSC testnet):

```bash
cd contracts && npm install && forge build
```

```bash
BSC_TESTNET_RPC_URL=https://bsc-testnet-rpc.publicnode.com forge test --ffi
```

`--ffi` lets the tests call [`test/prove.mjs`](contracts/test/prove.mjs), which builds real Semaphore proofs.

Web app:

```bash
cd web && npm install && cp .env.example .env.local && npm run dev
```

The veto relayer runs beside it with `npm run relayer` (set `FACTORY`, `RPC_URL` and a throwaway testnet `RELAYER_KEY`).

### Try it without testnet funds

Fork testnet locally, deploy there, and point the app at it:

```bash
anvil --fork-url https://bsc-testnet-rpc.publicnode.com --chain-id 97
```

Anvil's well-known dev accounts carry EIP-7702 delegations on the real testnet that sweep incoming BNB. Clear them on your fork with `cast rpc anvil_setCode <account> 0x`.

### Deploy to BSC testnet

```bash
cd contracts && MIN_VETO_WINDOW=600 forge script script/Deploy.s.sol --rpc-url https://bsc-testnet-rpc.publicnode.com --account <keystore> --broadcast
```

`MIN_VETO_WINDOW` is the shortest veto window a creator may pick, in seconds. Leave it unset for three days; 600 is for demos. Put the printed factory address in `VITE_FACTORY` and `FACTORY`.

## Layout

| Path | What |
|---|---|
| `contracts/src/BlackballLauncher.sol` | Sale, launch, payouts, veto |
| `contracts/src/BlackballLauncherFactory.sol` | Flap `lf-v1` factory |
| `contracts/src/flap/` | Flap's base contracts, unchanged, from [FlapPoolLaunchVaultExample](https://github.com/flap-sh/FlapPoolLaunchVaultExample) at `29334f6` (MIT) |
| `web/` | React app and relayer |

## Addresses

App: https://blackball-seven.vercel.app

Contracts are not on the public testnet yet.

## License

MIT
