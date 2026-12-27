import { BaseError, ContractFunctionRevertedError, InsufficientFundsError } from "viem";

/** What the sale contract's own errors mean to the person who pressed the button. */
const REASONS: Record<string, string> = {
  SaleClosed: "This sale is sold out or past its deadline.",
  VetoClosed: "Voting on this payout has closed.",
  AlreadyVetoed: "This vote is already counted.",
  WrongScope: "This vote was made for another sale or another payout.",
  InvalidProof: "This vote does not match the tickets of this sale.",
  WindowStillOpen: "Voting is still open. Settle it after the deadline.",
  AlreadySettled: "This payout is already settled.",
  PayoutStillOpen: "Another payout is still open. Settle it first.",
  NothingToRequest: "There is no tax to ask for yet.",
  NothingToClaim: "There is nothing left to claim for this wallet.",
  RefundUnavailable: "Refunds open only when a sale misses its deadline.",
};

/** One plain line for any error. */
export function explain(error: unknown): string {
  if (error instanceof BaseError) {
    if (error.walk((cause) => cause instanceof InsufficientFundsError)) return "This wallet does not hold enough tBNB for this step.";
    const revert = error.walk((cause) => cause instanceof ContractFunctionRevertedError);
    const name = revert instanceof ContractFunctionRevertedError ? revert.data?.errorName : undefined;
    return (name && REASONS[name]) || error.shortMessage.split("\n")[0];
  }
  return error instanceof Error ? error.message.split("\n")[0] : "Something went wrong. Try again.";
}
