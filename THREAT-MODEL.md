# Threat model

## What Blackball protects

One thing: the link between a veto and the ticket (and so the wallet) behind it.

It does not hide who bought tickets, what they paid, when vetoes arrived, how many there were, or the result.

## Who is watching

| Observer | What they learn | What limits it |
|---|---|---|
| Creator, or anyone reading the chain | The list of ticket buyers and the number of vetoes | The proof does not say which ticket made it, and every proof in a sale has the same depth and size |
| Relayer operator | Your IP address and the proof you sent | It keeps no logs, and counts requests per address in memory for a minute; you can submit the proof yourself from an unlinked wallet |
| RPC node | Your IP address and which contract data your browser reads | Your browser downloads all spent nullifiers instead of asking about its own |
| Another website | Nothing, unless you sign the same message there | The signing message names the sale and warns about this |

## Ways the privacy fails

- **Small crowd.** You hide among the ticket holders. With ten tickets the crowd is ten. If every ticket vetoes, everyone knows everyone did.
- **Sending from your ticket wallet.** The transaction names you. The app warns before you do it.
- **Relayer and RPC node comparing notes.** The node can link your IP address to the wallet you browse with, and the relayer sees the same address with your proof. Together they can connect you to a veto. Use a VPN or a different network for one of them.
- **A second account in the same browser.** The chain does not link it to your ticket wallet, but the RPC node sees both addresses come from your IP address, and so may the maker of your wallet. Do not fund it from the ticket wallet, because that link is public.
- **Timing.** An observer who knows when you were online can guess from when a veto lands.
- **Creator buying tickets.** It shrinks the real crowd and raises the number of vetoes needed. The money goes into the pool like anyone else's.
- **Stolen signature.** The ticket secret comes from a wallet signature over the sale address. Whoever holds that signature can find your tickets and veto with them.

## Fixed on 26 December 2026

In our first testnet deployment a proof from ticket 9 or 10 of a ten ticket sale had depth 2 instead of 4, because the last tickets sit closer to the root of the tree. The depth is public, so [one of its three votes](https://testnet.bscscan.com/tx/0x149ae102e401fe82767756f5fbc723302a1a9fb4a41d3b3ea78f33ccc2a3a67e) could be narrowed down to two tickets. Now the app proves at the full depth of the sale, and the contract refuses any other depth, so a different client cannot make the same mistake. [`vote-shape.test.ts`](web/test/vote-shape.test.ts) compares the first and last tickets of 10 and 25 ticket sales. The old factory, `0x26002cb7C3741AA1982d51Eae38d9BB610F47D73`, still has the problem, and the app no longer uses it.

## Money

| Risk | Handling |
|---|---|
| A copied or repeated veto proof | Each nullifier counts once per payout |
| A proof replayed on another payout or sale | The proof's scope is the chain, sale and payout number |
| A relayer changes a proof | Verification fails; it can only delay or refuse to send |
| Someone registers your pending commitment first | The app moves on to your next unused secret |
| A sale never fills | Buyers take a full refund after the deadline |
| A sale in a worthless token | The contract accepts only tokens Flap's Portal launches against |
| The creator never asks for a payout | The tax stays in the contract. There is no way out for it today |

## Trusted

- Flap's Portal and factory, which must enable a launcher factory before mainnet use.
- Semaphore's verifier, and the proving files your browser downloads from the public `snark-artifacts` CDN.
- The browser and the wallet. Some smart and MPC wallets sign differently each time and cannot rebuild the ticket secret, so they cannot veto.

## Not done

No audit.

The relayer takes five requests a minute from one address and sends about ten votes per 100 blocks. It sends no vote to a payout that already has enough to be blocked. The budget is shared by all sales. Someone who opens a sale and buys its tickets can use it up with valid votes and keep the relayer from sending yours before the deadline, or spend its gas. A vote can then only go out from a wallet, which is public.
