import type { Sale } from "./useSale.ts";

export type StepKey =
  | "connect" | "buy" | "share" | "refund" | "claim" | "trade" | "collect" | "ask" | "vote" | "settle" | "share-out" | "withdraw" | "wait";

/** What the person looking at this sale can do now, most useful thing first. The matching button is the bright one. */
export function nextStep(sale: Sale, isCreator: boolean): { key: StepKey; text: string } {
  const held = sale.mine?.tickets ?? 0;
  const left = sale.ticketCount - sale.sold;
  const open = sale.payout && !sale.payout.settled ? sale.payout : undefined;

  if (!sale.launched && sale.now >= sale.saleDeadline) {
    if (held > 0) return { key: "refund", text: "Take your money back. This sale did not fill in time." };
    return sale.account
      ? { key: "wait", text: "Pick another sale. This one did not fill in time, and this wallet has nothing in it." }
      : { key: "connect", text: "This sale did not fill in time. Connect the wallet that bought a ticket to get its money back." };
  }
  if (!sale.launched) {
    if (!sale.account) return { key: "connect", text: "Connect a wallet to buy a ticket. Each ticket is one secret vote." };
    if (held === 0) return { key: "buy", text: "Buy a ticket. Each one is a secret vote on the creator's payouts." };
    return {
      key: "share",
      text: `${left} more ${left === 1 ? "ticket" : "tickets"} must sell before the token launches. Send the link to other buyers, or buy more yourself.`,
    };
  }
  if (open && sale.now >= open.deadline) return { key: "settle", text: "Settle the payout. Voting is over, so this sends the money where the vote decided. Anyone may do it." };
  if (open && open.vetoes >= sale.vetoesNeeded) {
    return { key: "wait", text: "The payout is blocked. When voting closes, settle it here and the ticket holders share the money." };
  }
  if (open) {
    if (!sale.account) return { key: "vote", text: "A vote is open. Connect the wallet that holds your ticket." };
    if (held > 0) return { key: "vote", text: "Vote now if you want to block this payout. Doing nothing lets it through." };
    return { key: "wait", text: "A vote is open, and only ticket holders can vote. This wallet holds no ticket." };
  }
  if (!sale.account) return { key: "connect", text: "The token has launched. Connect a wallet to trade it, or to claim what your tickets earned." };
  if ((sale.mine?.vetoShare ?? 0n) > 0n) return { key: "share-out", text: "Claim your share of the blocked payout." };
  if (isCreator && sale.creatorOwed > 0n) return { key: "withdraw", text: "Withdraw your payout. The buyers let it through." };
  if (sale.waitingTax && sale.waitingTax.amount > 0n) return { key: "collect", text: "Flap holds trade tax for this sale. Bring it in, so that the creator can ask for it. Anyone may." };
  if (sale.available > 0n) {
    return isCreator
      ? { key: "ask", text: "Ask for the tax. Your buyers then get to vote on it." }
      : { key: "wait", text: "Wait for the creator to ask for the tax. Voting opens at that moment." };
  }
  if (held > 0 && !sale.mine?.tokensClaimed) return { key: "claim", text: "Claim the tokens your tickets bought. Your vote stays yours." };
  if (sale.payout) {
    const { id, vetoes } = sale.payout;
    const result =
      vetoes < sale.vetoesNeeded
        ? `Payout ${id} went to the creator.`
        : held > 0
          ? `Payout ${id} was blocked, and you have your share.`
          : `Payout ${id} was blocked. The ticket holders can claim its money here.`;
    return { key: "trade", text: `${result} New trades bring in new tax, and the creator has to ask for it again.` };
  }
  return { key: "trade", text: `The creator's money is a tax on trades, and none has arrived yet. Buy some ${sale.symbol}, then sell it, and the tax arrives.` };
}
