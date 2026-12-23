# Video pitch and X post

Target length 2:30. Record the app on BSC testnet with a browser wallet. Run `npm run deploy:testnet` first; it does everything below once and lists the transactions in `docs/testnet-run.md`. Record a second sale in the app at 10 tickets of 150 test USD, veto share 30%, veto window 10 minutes. Everything shown must be a real transaction.

## Script

| Time | On screen | Voice |
|---|---|---|
| 0:00 | Scroll to the practice round: a black ball drops into the tray | "This creator just asked for the tax money. Three backers said no, and the creator will never know which three." |
| 0:15 | Page headline, then scroll "How the veto works" | "Blackball lets the backers of a Flap token launch block the creator's tax payouts without anyone learning who voted against them." |
| 0:30 | Open a sale, then BscScan of the launch transaction | "A sale is ten tickets at the same price. The last ticket launches the token on Flap Pool Launch in that same transaction. The raise goes into the pool and the LP is burned." |
| 0:55 | Buy a ticket, sign message | "Each ticket registers a Semaphore identity. The secret comes from a wallet signature and never leaves the browser." |
| 1:10 | Creator presses Request | "Trades on PancakeSwap pay a tax, and it lands in this contract. The creator can only ask for it." |
| 1:25 | Make a veto proof, send through the relayer, BscScan showing the relayer as sender | "A veto is a zero-knowledge proof: I hold a ticket, I have not voted on this payout yet. A relayer sends it, so my wallet never appears." |
| 1:55 | Third black ball, settle, claim share | "Three of ten reaches the line. The payout is split between the backers instead." |
| 2:10 | "What stays public" section | "Ticket buyers and veto counts are public. Only the link between them is hidden. In a ten ticket sale you hide among ten." |
| 2:25 | Name and repo link | "Blackball. Testnet, open source." |

## X post

> Blackball lets the backers of a Flap token launch block the creator's tax payouts without anyone learning who voted against them.
>
> Fixed-price tickets, launch on Flap Pool Launch, anonymous veto with Semaphore. BSC testnet.
>
> [video] [app] [repo] @flapdotsh @BNBCHAIN #BNBChain
