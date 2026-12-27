import { TransactionNotFoundError, WaitForTransactionReceiptTimeoutError, type Hex, type TransactionReceipt } from "viem";
import { publicClient } from "./chain.ts";
import { PlainError } from "./errors.ts";

const PATIENCE = 90_000;
/** A transaction the network does not know after this long was dropped. */
const DROPPED_AFTER = 10 * 60_000;

/** Sent, and still without a result. The money may move at any moment, so nobody should send it again. */
export class StillWaiting extends Error {}

/** Waits for the result of a sent transaction. Throws a plain sentence when it failed, was cancelled or was dropped. */
export async function settled(hash: Hex, sentAt: number): Promise<TransactionReceipt> {
  let cancelled = false;
  try {
    const receipt = await publicClient.waitForTransactionReceipt({
      hash,
      timeout: PATIENCE,
      onReplaced: ({ reason }) => {
        cancelled = reason !== "repriced";
      },
    });
    if (cancelled) throw new PlainError("It was cancelled or replaced in your wallet. Only the network fee was spent.");
    if (receipt.status !== "success") throw new PlainError("The sale refused it on chain. Only the network fee was spent.");
    return receipt;
  } catch (error) {
    if (error instanceof PlainError) throw error;
    if (error instanceof WaitForTransactionReceiptTimeoutError && Date.now() - sentAt > DROPPED_AFTER && (await unknown(hash))) {
      throw new PlainError("BSC testnet does not know this transaction. Look at the activity in your wallet: if it is not there either, try again.");
    }
    throw new StillWaiting("", { cause: error });
  }
}

const unknown = (hash: Hex) =>
  publicClient.getTransaction({ hash }).then(
    () => false,
    (error: unknown) => error instanceof TransactionNotFoundError,
  );
