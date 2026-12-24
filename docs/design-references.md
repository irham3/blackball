# Design references

Principles only. No layout, asset, illustration or wording is copied.

## What each object stands for

| On the page | In the product | What its movement means |
|---|---|---|
| Ballot box with a cloth sleeve | The launcher contract, which counts votes | Nothing moves until someone votes |
| The sleeve that hides your hand | The zero-knowledge proof: a ticket holder voted, no name | The ball goes in and the cloth bulges around it |
| Ten balls in the drawer | Ten tickets in the vote on one payout | They roll loose, so no position belongs to a ticket |
| Black ball, "Block it" | A veto | Three of ten block the payout |
| White ball, "Pay it" | A ticket that does not veto. On chain this sends nothing | The payout goes through |
| Ten coins | The trade tax the creator asked for | Blocked: one coin per buyer. Paid: they roll away to the creator |
| Blue card | What the public chain shows the creator | The count changes, "Hidden" does not |
| Rack of ten balls | The ticket sale | One ball per ticket sold |
| Large coin | The token, launched on Flap by the last ticket | Rolls in when the rack is full |
| Bowl of coins | Trade tax held in the contract | Fills as people trade |
| Signs on the wall | Flap above the token, BNB Chain above the tax held in our contract | Still. Hidden on low screens, where the footer shows both logos |
| Bell | The creator's request for a payout | Rings, which opens the vote |
| Blue cloth on the open book | Data a reader cannot see | Covers and uncovers when you pick a reader |
| Window light, table, post between the rooms | Background | Only the light changes, slightly |

## Cold read, 23 December 2026

A reader who knew nothing about the project saw three screenshots, in this order.

| Screenshot | What they said it does | Result |
|---|---|---|
| Desktop, headline and text covered | "A blind vote on whether a creator gets paid. White ball = pay, black ball = block" | Subject right |
| Desktop, first screen | "Lets buyers of new tokens on Flap secretly vote to stop the creator from collecting the trading tax" | Product and user right |
| Phone, first screen | "A secret vote to block a token creator's tax payout" | Product and user right |

They would press "Block it" first, and expected the count to reach three and the payout to stop.

| What confused them | What changed |
|---|---|
| How many black balls block a payout | The text and the blue card both say three |
| "You hold a ticket": am I one of the ten? | "You are one of ten buyers" |
| "Try a real vote" next to the buttons on the box | The link is now "Build a real proof" |
| "Sales" reads like a shop | "Token sales" |
| Flap is not explained | "The launch site Flap" |
| On a phone the two headlines run together | A full stop and a gap between them |
| The payout label covers the sleeve on a phone | Moved lower |
| The sleeve looks like a cupcake liner | Kept. They still read it as the part that hides your hand |

## Sources

Opened and looked at before the CSS was written. Pinterest asked for a sign-in, so it was skipped.

| Source | What we took | What we changed |
|---|---|---|
| [Mahogany ballot box, Thomaston auction](https://www.invaluable.com/auction-lot/19th-c-masonic-black-ball-voting-box-in-mahogany-7004-c-ad2434ca01) | Turned mouth, drawer below, blue cloth lining | A cloth sleeve in the mouth, and no lodge symbols |
| [Oak ballot box with drawer, Etsy](https://www.etsy.com/listing/4452630339/antique-fraternal-ballot-box-with) | The curved lid and the loose balls in an open drawer | Our own profile, ten balls for ten tickets |
| [Ballot box with handle, Invaluable](https://www.invaluable.com/auction-lot/masonic-ballot-box-384a-c-90c4477aee) | Seeing the count from above while the mouth hides the hand | The camera rises when the drawer opens |
| [OkiDoki wooden toys by Digi Echoes, Dribbble search](https://dribbble.com/search/wooden-3d-landing-page) | Real objects standing on the page, with calm space above for type | One object the visitor works, and the headline split on both sides of it |
| [Sustainable debit cards by Tridimensi, Dribbble search](https://dribbble.com/search/wooden-3d-landing-page) | Wood lit warmly against a dark ground | The logo's oxblood as the wall |

All of it is drawn in code. No photo or model is used.
