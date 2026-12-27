import {
  BaseError,
  ContractFunctionRevertedError,
  HttpRequestError,
  InsufficientFundsError,
  TimeoutError,
} from "viem";

/** An error whose message is already written for the visitor. */
export class PlainError extends Error {}

export const COUNTED = "This vote is already counted.";

/** What the sale contract's own errors mean to the person who pressed the button. */
const REASONS: Record<string, string> = {
  SaleClosed: "This sale is sold out or past its deadline.",
  VetoClosed: "Voting on this payout has closed.",
  AlreadyVetoed: COUNTED,
  WrongScope: "This vote was made for another sale or another payout.",
  InvalidProof: "This vote does not match the tickets of this sale.",
  WindowStillOpen: "Voting is still open. Settle it after the deadline.",
  AlreadySettled: "This payout is already settled.",
  PayoutStillOpen: "Another payout is still open. Settle it first.",
  NothingToRequest: "There is no tax to ask for yet.",
  NothingToClaim: "There is nothing left to claim for this wallet.",
  RefundUnavailable: "Refunds open only when a sale misses its deadline.",
};

const REFUSED = 4001;
const ALREADY_ASKING = -32002;

/** The code a wallet answers with, found anywhere in the chain of causes. */
function walletCode(error: unknown): unknown {
  for (let cause = error; typeof cause === "object" && cause !== null; cause = "cause" in cause ? cause.cause : undefined) {
    if ("code" in cause && (cause.code === REFUSED || cause.code === ALREADY_ASKING)) return cause.code;
  }
  return undefined;
}

/** The contract's own refusal inside an error, if there is one. */
export function contractError(error: unknown) {
  const revert = error instanceof BaseError && error.walk((cause) => cause instanceof ContractFunctionRevertedError);
  return revert instanceof ContractFunctionRevertedError ? revert : undefined;
}

/** The contract, or the relayer that asked it, already has this vote. */
export const isCounted = (error: unknown) =>
  contractError(error)?.data?.errorName === "AlreadyVetoed" || (error instanceof PlainError && error.message === COUNTED);

/** One plain line for an error this app knows. */
export function known(error: unknown): string | undefined {
  if (error instanceof PlainError) return error.message;
  const code = walletCode(error);
  if (code === REFUSED) return "You refused it in the wallet, so nothing was sent.";
  if (code === ALREADY_ASKING) return "Your wallet already has a request open. Open the wallet and answer it there.";
  if (error instanceof BaseError) {
    if (error.walk((cause) => cause instanceof InsufficientFundsError)) return "This wallet does not hold enough tBNB for this step.";
    const revert = contractError(error);
    if (revert) return revert.data && REASONS[revert.data.errorName];
    if (error.walk((cause) => cause instanceof HttpRequestError || cause instanceof TimeoutError)) {
      return "BSC testnet did not answer, so nothing was sent. Try again in a minute.";
    }
  }
  return undefined;
}

/** One plain line for any error. What it does not know goes to the console, not to the visitor. */
export function explain(error: unknown): string {
  const reason = known(error);
  if (reason) return reason;
  console.error(error);
  return contractError(error)
    ? "The contract refused this step, so nothing was sent. The sale may have moved on. Look at it again and retry."
    : "Something went wrong, and this step was not sent. Try again, or reload the page.";
}
