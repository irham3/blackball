# Threat model

## What Blackball protects

One thing: the link between a veto and the ticket (and so the wallet) behind it.

It does not hide who bought tickets, what they paid, when vetoes arrived, how many there were, or the result.

## Who is watching

| Observer | What they learn | What limits it |
|---|---|---|
| Creator, or anyone reading the chain | The list of ticket buyers and the number of vetoes | The proof does not say which ticket made it |
| Relayer operator | Your IP address and the proof you sent | It keeps no logs; you can submit the proof yourself from an unlinked wallet |
| RPC node | Your IP address and which contract data your browser reads | Your browser downloads all spent nullifiers instead of asking about its own |
| Another website | Nothing, unless you sign the same message there | The signing message names the sale and warns about this |

## Ways the privacy fails

- **Small crowd.** You hide among the ticket holders. With ten tickets the crowd is ten. If every ticket vetoes, everyone knows everyone did.
- **Sending from your ticket wallet.** The transaction names you. The app warns before you do it.
- **Relayer and RPC node comparing notes.** The node can link your IP address to the wallet you browse with, and the relayer sees the same address with your proof. Together they can connect you to a veto. Use a VPN or a different network for one of them.
- **Timing.** An observer who knows when you were online can guess from when a veto lands.
- **Creator buying tickets.** It shrinks the real crowd and raises the number of vetoes needed. The money goes into the pool like anyone else's.
- **Stolen signature.** The ticket secret comes from a wallet signature over the sale address. Whoever holds that signature can find your tickets and veto with them.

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

No audit, and no rate limit on the relayer.
