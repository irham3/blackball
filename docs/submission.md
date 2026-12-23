# Submission

Track: Flap (BNB Chain Privacy Hackathon).

**Project name:** Blackball

**One line:** Blackball lets the backers of a Flap token launch block the creator's tax payouts without anyone learning who voted against them.

**Description:**

A creator sells a fixed number of same-priced tickets. The last ticket launches the token on Flap Pool Launch in the same transaction, so the whole raise goes into the pool and the LP is burned. Trade tax then collects in the launcher contract, where the creator can only ask for it.

Each payout request opens a veto window. A backer proves in zero knowledge (Semaphore) that they hold a ticket and have not voted on this payout yet, and a relayer sends the proof so their wallet never appears. If enough tickets veto, the money is split between the backers. Otherwise it goes to the creator.

**Why privacy matters here:** a backer who objects in public can be left out of the next sale. A private veto lets them say no without putting their name on it.

**What is private and what is not:** only the link between a veto and a ticket is hidden. Buyers, amounts paid, veto counts and outcomes are public. In a ten ticket sale you hide among ten.

**Built with:** Solidity, Flap Pool Launch (LauncherFactory and Launcher, spec lf-v1), Semaphore v4, Foundry fork tests against the live Portal, React, viem.

**Status:** testnet prototype, not audited, not yet deployed to the public testnet. Flap has to audit and enable a factory before it can run on mainnet.

## Requirement to evidence

Flap track, BNB Chain Privacy Hackathon. The judging lines are marked provisional on HackQuest.

| Requirement or rubric line | Where it is met | State |
|---|---|---|
| Flap Pool Launch integration: a working integration | `contracts/src/BlackballLauncher.sol`, `BlackballLauncherFactory.sol`; fork test `contracts/test/Blackball.fork.t.sol` against the deployed Portal | Met on a fork. Not yet on the public testnet |
| Privacy design: what is protected and how | [THREAT-MODEL.md](../THREAT-MODEL.md), "What stays public" on the site | Met |
| Originality and utility: what it adds for issuers or participants | Anonymous veto over the creator's tax payouts; [README](../README.md#the-problem) | Met |
| Working prototype: the core launch flow end to end | Web app: create, buy, launch, request, veto, settle, claim, run on a local fork. One command repeats the flow without a browser: `npm run demo:fork` in `web/` ([script](../web/scripts/fork-demo.ts)) | Met locally. No public transactions yet |
| Codebase link | https://github.com/irham3/blackball | Met |
| App link | https://blackball-seven.vercel.app | Met; live sales wait for the testnet deployment |
| X post link | [Draft](video-and-post.md) | Not met |
| Video pitch link | [Script](video-and-post.md) | Not met |

