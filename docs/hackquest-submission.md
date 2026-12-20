# HackQuest form text

Track: Flap (BNB Chain Privacy Hackathon). Fill the links after they exist and check the form's own field limits.

**Project name:** Blackball

**One line:** Blackball lets the backers of a Flap token launch block the creator's tax payouts without anyone learning who voted against them.

**Description:**

A creator sells a fixed number of same-priced tickets. The last ticket launches the token on Flap Pool Launch in the same transaction, so the whole raise goes into the pool and the LP is burned. Trade tax then collects in the launcher contract, where the creator can only ask for it.

Each payout request opens a veto window. A backer proves in zero knowledge (Semaphore) that they hold a ticket and have not voted on this payout yet, and a relayer sends the proof so their wallet never appears. If enough tickets veto, the money is split between the backers. Otherwise it goes to the creator.

**Why privacy matters here:** a backer who objects in public can be shut out of the next launch or harassed by the creator. With a private veto they can say no and keep the relationship.

**What is private and what is not:** only the link between a veto and a ticket is hidden. Buyers, amounts paid, veto counts and outcomes are public. In a ten ticket sale you hide among ten.

**Built with:** Solidity, Flap Pool Launch (LauncherFactory and Launcher, spec lf-v1), Semaphore v4, Foundry fork tests against the live Portal, React, viem.

**Status:** testnet prototype, not audited. Flap has to audit and enable a factory before it can run on mainnet.

## Links

| Field | Value |
|---|---|
| Codebase | https://github.com/irham3/blackball |
| App | https://blackball-seven.vercel.app |
| X post | |
| Video pitch | |
| Contracts (BSC testnet) | |
