# Submission

Track: Flap (BNB Chain Privacy Hackathon).

**Project name:** Blackball

**One line:** Blackball lets the buyers of a new token on Flap block its creator's payouts in a secret vote.

**Description:**

A creator sells a fixed number of same-priced tickets, in BNB or in a dollar token that Flap accepts. The last ticket launches the token on Flap Pool Launch in the same transaction, so the whole raise goes into the pool and the LP is burned. Trade tax then collects in the launcher contract, where the creator can only ask for it.

Each payout request opens a veto window. A backer proves in zero knowledge (Semaphore) that they hold a ticket and have not voted on this payout yet, and a relayer sends the proof so their wallet never appears. If enough tickets veto, the money is split between the backers. Otherwise it goes to the creator.

**Why privacy matters here:** a backer who objects in public can be left out of the next sale. A private veto lets them say no without putting their name on it.

**What is private and what is not:** only the link between a veto and a ticket is hidden. Every proof in a sale has the same depth and size, and the contract refuses any other. Buyers, amounts paid, veto counts and outcomes are public. In a ten ticket sale you hide among ten.

**Built with:** Solidity, Flap Pool Launch (LauncherFactory and Launcher, spec lf-v1), Semaphore v4, Foundry fork tests against the live Portal, React, viem.

**Status:** live on BSC testnet with verified source, fork tests against Flap's own Portal, and a [whole public sale](testnet-run.md). Mainnet needs Flap to review the factory and turn it on. Details are in [SECURITY.md](../SECURITY.md).

**Who uses it and why now:** backers of Flap Pool Launch tokens, where the creator can keep earning trade tax long after the sale. Pool Launch lets the launch contract hold that tax, so backers can finally be given a say in it.

**What is different:** sealed bids and hidden contributions protect people during the sale. Blackball protects them afterwards, when the creator wants the money.

<img src="../web/public/brand/partners/bnb-chain-on-dark.svg" alt="BNB Chain" height="44"> <img src="../web/public/brand/partners/flap-on-dark.svg" alt="Flap" height="44">

**Why BNB Chain and Flap:** the veto works because Flap's Portal pays the trade tax into our launcher contract. Take Flap out and there is nothing to veto.

## Requirement to evidence

Flap track, BNB Chain Privacy Hackathon. The judging lines are marked provisional on HackQuest.

| Requirement or rubric line | Where it is met | State |
|---|---|---|
| Flap Pool Launch integration: a working integration | `contracts/src/BlackballLauncher.sol`, `BlackballLauncherFactory.sol`; five fork tests in `contracts/test/Blackball.fork.t.sol` against the deployed Portal, for sales in BNB and in test USD | Met on BSC testnet: [factory](https://testnet.bscscan.com/address/0xd95291C86793Af5141a3628aE0a628d473F8B139), [every transaction](testnet-run.md) |
| Privacy design: what is protected and how | [THREAT-MODEL.md](../THREAT-MODEL.md), "What stays private" in the [docs](https://blackball-app.pages.dev/#docs) | Met |
| Originality and utility: what it adds for issuers or participants | Anonymous veto over the creator's tax payouts; [README](../README.md#the-problem) | Met |
| Working prototype: the core launch flow end to end | Web app: create, buy, launch, trade, bring in the tax, request, veto, settle, claim, refund, run on a local fork. One command repeats the flow without a browser: `npm run demo:fork` in `web/` ([script](../web/scripts/demo.ts)) | Met. The script ran the flow on public testnet ([links](testnet-run.md)); the web app's own buttons were tested on a local fork |
| Codebase link | https://github.com/irham3/blackball | Met |
| App link | https://blackball-app.pages.dev, live sales at https://blackball-app.pages.dev/app | Met; it lists the live testnet sales |
| X post link | https://x.com/irhamtria/status/2137082387628785907 | Met |
| Video pitch link | Film with the public testnet run | [Published, 2:12](https://youtu.be/oA5qnWzKAVc) |

