import { useState } from "react";
import type { Hex } from "viem";
import { publicClient } from "./chain.ts";
import { explain } from "./errors.ts";

export interface Status {
  busy: boolean;
  message?: string;
  failed?: boolean;
}

export async function confirmed(hash: Hex) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error("The transaction reverted.");
}

/** Runs one wallet action at a time and reports it in plain words. */
export function useAction(onDone?: () => Promise<void>) {
  const [status, setStatus] = useState<Status>({ busy: false });

  async function run(label: string, action: () => Promise<Hex | string>) {
    setStatus({ busy: true, message: `${label}…` });
    try {
      const result = await action();
      if (result.startsWith("0x")) {
        await confirmed(result as Hex);
        setStatus({ busy: false, message: `${label}: done` });
      } else {
        setStatus({ busy: false, message: result });
      }
    } catch (error) {
      setStatus({ busy: false, failed: true, message: explain(error) });
    }
    // Also after a failure: the sale may have moved on, which is often why it failed.
    await onDone?.();
  }

  return { status, run };
}
