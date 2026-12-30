<picture>
  <source media="(prefers-color-scheme: dark)" srcset="web/public/brand/lockup-dark.svg">
  <img src="web/public/brand/lockup-light.svg" alt="Blackball" height="56">
</picture>

Blackball lets the buyers of a new token on Flap block its creator's payouts in a secret vote.

[![License: MIT](https://img.shields.io/badge/license-MIT-1a1411)](LICENSE)

**App:** https://blackball-app.pages.dev. **Film:** [2:12 on YouTube](https://youtu.be/oA5qnWzKAVc). See also the [threat model](THREAT-MODEL.md) and the [submission checklist](docs/submission.md).

Built on <a href="https://www.bnbchain.org"><img src="web/public/brand/partners/bnb-chain-on-dark.svg" alt="BNB Chain" height="44" align="middle"></a> with <a href="https://flap.sh"><img src="web/public/brand/partners/flap-on-dark.svg" alt="Flap" height="44" align="middle"></a> Pool Launch

![A wooden ballot box with three black balls among ten, and a red payout slip that says Blocked](docs/screenshot-desktop.jpg)

## Use it

Everything runs in the browser on BSC testnet, with test money only.

1. Open the [app](https://blackball-app.pages.dev) and press **Drop my black ball**. Your browser makes a real zero-knowledge vote and checks it. Drop a second one and the box refuses it.
2. Follow a whole sale in the [example](https://blackball-app.pages.dev/#example): buy the last three tickets, ask for the tax, press **Drop black**, settle. It takes under a minute and needs no wallet. Its numbers are made up and nothing is sent.
3. Buy a ticket in the [live sale](https://blackball-app.pages.dev/app). The app adds BSC testnet to your wallet and mints the test USD. You need a little free tBNB: the [faucet](https://www.bnbchain.org/en/testnet-faucet) gives it to wallets that hold 0.002 BNB on mainnet, and [BNB Chain's Telegram bot](https://t.me/bnbchain_official_bot) takes requests in chat.
4. [Open your own sale](https://blackball-app.pages.dev/app#open) with **Fill in a sale for one person**. With two tickets and a 10-minute vote you can be the creator and every buyer: buy both tickets, trade the token, ask for the tax, block it, and claim your share.

The [docs](https://blackball-app.pages.dev/#docs) cover voting, opening your own sale, and reading a sale from code.

![Three black balls blocked the payout, and the money is split between ten tickets](docs/screenshot-example.jpg)

It is for people who buy into token launches and want a say in what the creator takes out afterwards. The creator cannot touch the trade tax until the buyers have had time to stop it.

## The problem

A token creator collects trade tax. Backers who think the money is being misused can sell, or they can complain in public under a wallet the creator can see, and risk being left out of the next sale. Blackball gives them a veto that carries no name.

## How it works

```mermaid
sequenceDiagram
  participant C as Creator
  participant B as Backer
  participant L as Launcher contract
  participant F as Flap Portal
  participant R as Relayer
  C->>F: newLauncher(factory, config)
  F->>L: create the sale
  B->>L: buyTicket(commitment)
  L->>F: last ticket: launchTaxTokenV2
  F-->>L: 80% of the 3% trade tax
  C->>L: requestPayout()
  B->>R: zero-knowledge proof, no wallet
  R->>L: veto(id, proof)
  L->>L: settle(id)
  alt vetoes reach the line
    L-->>B: payout split per ticket, claimed by holders
  else below the line
    L-->>C: payout to the creator
  end
```

1. A creator opens a sale: BNB or a dollar token that Flap accepts, ticket price, ticket count, veto share (10 to 50% of tickets), sale length and veto window.
2. Each ticket adds one [Semaphore](https://semaphore.pse.dev) identity commitment to the sale's group.
3. The last ticket launches the token on [Flap Pool Launch](https://docs.flap.sh/en/flap/v2/developers/pool-launch/build-on-pool-launch) in the same transaction. The whole raise and half the supply seed the pool, the LP is burned, and ticket holders claim the other half. An unfilled sale refunds in full.
4. The creator can only ask for the tax. Asking opens the veto window.
5. A veto is a proof that says "I hold a ticket and have not voted on this payout". Its scope is the payout, so one ticket vetoes each payout once. Anyone can submit it, including the relayer in [`web/api/veto.ts`](web/api/veto.ts).
6. `settle` sends the money to the creator, or splits it between tickets if vetoed.

## What Flap does here

| Step | Flap contract call |
|---|---|
| A sale is created and registered | `newLauncher` on the Portal, which calls our `BlackballLauncherFactory` |
| The last ticket launches the token | `launchTaxTokenV2`, sent by `BlackballLauncher` in the buyer's transaction |
| Trades pay for the vote | The token's tax processor sends 80% of the tax to the launcher contract |

Take Flap out and there is no money to vote on.

## What an observer sees

| | Objecting in public | Vetoing on Blackball |
|---|---|---|
| Who objected | Your wallet | One of the ticket holders |
| Which ticket | Known | Not in the proof. Every proof in a sale has the same depth and size |
| Who sent the transaction | You | The relayer |
| Who bought tickets, and what they paid | Public | Public |
| How many objected, and the result | Visible | Public |

The limits matter. With ten tickets you hide among ten, and if every ticket vetoes, nothing is hidden. The relayer sees your IP address, and the RPC node sees which sale you read. The full list is in the [threat model](THREAT-MODEL.md).

## What is real and what is not

| Part | State |
|---|---|
| Contracts, including the launch on Flap | On BSC testnet, source verified on Sourcify. Also tested on a fork of BSC testnet against Flap's deployed Portal, with real Semaphore proofs, for sales in BNB and in test USD |
| Ballot box on the first page | Your vote is a real proof, made and checked in your browser. The other votes and the count are an example, with the amounts of our testnet run. Nothing is sent |
| "Search a real vote" below the docs | Read from BSC testnet by [`scripts/run-data.ts`](web/scripts/run-data.ts) and stored with the site |
| Vote in the example sale | Real proof and verification in your browser; no chain transaction |
| Full sale through the web app | Run on a local fork of BSC testnet with scripted wallets, on the production build, once by one wallet that did every step and once by separate ones: create, buy, launch, trade, bring in the tax, payout request, three vetoes with the relayer on and three with it off, settle, claim, a payout that nobody blocks, and a refund after an unfilled sale. Not yet with a real wallet extension |
| Test USD | The dollar token Flap's testnet Portal launches against. Anyone can mint it and it has no value |
| Trade tax, relayer and payout split | Run on public BSC testnet by our script: ten tickets, a launch, real router trades, three proofs sent by the relayer code, and a blocked payout. [Every transaction](docs/testnet-run.md). One operator held all the wallets |
| Token sales on the website | Live sales read from BSC testnet. The example sale has made-up numbers, says so, and works without a wallet |
| Veto relayer | On at [blackball-app.pages.dev](https://blackball-app.pages.dev/api/veto) since 30 December 2026. That day it read a real ticket's proof and refused it, because the only payout so far has closed. The hosted copy has not sent a vote on public testnet yet; the same code did, when our script ran it. If it is off or out of gas, the app says so and you can send your vote from a wallet that has nothing to do with the sale. That wallet is public |
| Mainnet | Flap has to review the factory and turn it on first |

## Layout

| Path | What |
|---|---|
| `contracts/src/BlackballLauncher.sol` | Sale, launch, payouts, veto |
| `contracts/src/BlackballLauncherFactory.sol` | Flap `lf-v1` factory |
| `contracts/src/flap/` | Flap's base contracts, unchanged, from [FlapPoolLaunchVaultExample](https://github.com/flap-sh/FlapPoolLaunchVaultExample) at `29334f6` (MIT) |
| `web/` | React app and relayer |

## Addresses

| What | Address (BSC testnet, chain 97) |
|---|---|
| Flap Pool Launch Portal, used by the contracts | `0x000042108465206185A077Edc3F3fd2b49060000` |
| Test USD, accepted by the Portal | `0x190C989D5665a0e404B444b53CAE9AbCfb600157` |
| Blackball factory | [`0xd95291C86793Af5141a3628aE0a628d473F8B139`](https://testnet.bscscan.com/address/0xd95291C86793Af5141a3628aE0a628d473F8B139), [verified source](https://repo.sourcify.dev/97/0xd95291C86793Af5141a3628aE0a628d473F8B139) |
| Finished sale, payout blocked | [`0x0F89c7ecAD3232E565472bd72a965b42122D6F17`](https://testnet.bscscan.com/address/0x0F89c7ecAD3232E565472bd72a965b42122D6F17) |
| Token it launched on Flap | [`0xb0269C021a323CDd25033ef0cd29187e71597777`](https://testnet.bscscan.com/address/0xb0269C021a323CDd25033ef0cd29187e71597777) |
| Open sale to try, until 9 February 2027 | [`0xc2aEBb4ba9171dDDfC83B8fcf7363804e1d877f5`](https://testnet.bscscan.com/address/0xc2aEBb4ba9171dDDfC83B8fcf7363804e1d877f5) |
| Relayer used in the run | [`0xd2608B3f1002D20EecC0A8Fc8c383a65ab320689`](https://testnet.bscscan.com/address/0xd2608B3f1002D20EecC0A8Fc8c383a65ab320689) |

Transaction links for every step are in [docs/testnet-run.md](docs/testnet-run.md).

## Contributing

Needs Foundry, Node 22.18 or later, and git.

The web app, in three commands:

```bash
git clone --recurse-submodules https://github.com/irham3/blackball
```

```bash
npm install --prefix blackball/web
```

```bash
npm run dev --prefix blackball/web
```

The rest of this section covers the contracts and a full sale. Start each command from the repository folder.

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

### Rehearse the deployment without testnet funds

```bash
cd web && npm install && npm run demo:fork
```

This starts a local fork of BSC testnet, deploys the contracts there and runs a whole sale through Flap's Portal. Ten tickets sell, the token launches, and router trades produce tax. Three backers veto through the relayer code, then the payout is split between the tickets. It takes about two minutes, uses keys made for that run, and stops with an error if any step is wrong. The fork is held at the 0.1 gwei testnet asks. The deployer starts with 0.009 tBNB, the same budget the public run asks for, and spends about 0.0084. Of that, 0.005 is the fee Flap's Portal charges for each sale.

### Use the web app on a local fork

Fork testnet locally, deploy there, and point the app at it:

```bash
anvil --fork-url https://bsc-testnet-rpc.publicnode.com --chain-id 97
```

Anvil's well-known dev accounts carry EIP-7702 delegations on the real testnet that sweep incoming BNB. Clear them on your fork with `cast rpc anvil_setCode <account> 0x`.

### Deploy to BSC testnet

Put a throwaway key with at least 0.009 tBNB in `contracts/.env` as `DEPLOYER_KEY=0x...`, then:

```bash
cd web && npm run deploy:testnet
```

It runs the same steps as the rehearsal on the public testnet, waits out the ten-minute veto window, and returns the unused gas to that key. The relayer keeps enough for about 20 more votes. A second sale for visitors opens only if the key can pay another Portal fee, so start with 0.014 tBNB to get both. Point the site at your own factory with `VITE_FACTORY` and `FACTORY`; without them it uses the one under [Addresses](#addresses). The factory address goes to `contracts/deployments/bsc-testnet.json`, the transaction links to `docs/testnet-run.md`, and the settings for the web app and relayer to `web/.env.testnet.local`, which git ignores. If it stops halfway, or you add tBNB later for the second sale, run it again. Finished steps and the keys made for the run are saved in `web/.env.testnet-run.json`, which git also ignores.

### Host the site

The site and the relayer run on Cloudflare Pages. From `web/`:

```bash
npm run build && npx wrangler pages deploy
```

Turn on the relayer with one command, also from `web/`:

```bash
npm run relayer:setup
```

It takes the relayer key left by `deploy:testnet`, or makes a new one in `.env.relayer`, which git ignores. It hands the key to Cloudflare without printing it, deploys the site, and prints the address to fund if the balance is low. The relayer takes five requests a minute from one address and sends about ten votes per 45 seconds in total. It sends none that a payout no longer needs. `functions/api/veto.ts` is the Cloudflare entry and `api/veto.ts` the Node one; both call `server/relay.ts`.

### Deploy the contracts alone

With a keystore:

```bash
cd contracts && MIN_VETO_WINDOW=600 forge script script/Deploy.s.sol --rpc-url https://bsc-testnet-rpc.publicnode.com --account <keystore> --broadcast
```

`MIN_VETO_WINDOW` is the shortest veto window a creator may pick, in seconds. Leave it unset for three days; 600 is for demos.

## Security

See [SECURITY.md](SECURITY.md) for the state of the contracts and to report a problem.

## License

[MIT](LICENSE)

The BNB Chain and Flap logos belong to their owners, who do not endorse this project. Sources: [SOURCES.md](web/public/brand/partners/SOURCES.md).
