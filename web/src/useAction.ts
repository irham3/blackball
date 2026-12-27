import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Hex, TransactionReceipt } from "viem";
import { explain } from "./errors.ts";
import { pending, type Pending } from "./pending.ts";
import { settled, StillWaiting } from "./settle.ts";

export interface Status {
  busy: boolean;
  message?: string;
  failed?: boolean;
  /** The transaction the message is about. */
  hash?: Hex;
  /** Set when the network has not answered yet: asks again, and never sends again. */
  checkAgain?: () => void;
}

export interface Step {
  report: (message: string) => void;
  /** Asks the wallet, remembers what was sent, and waits for the result. `ask` says what the wallet shows. */
  send: (write: () => Promise<Hex>, ask?: string, name?: string) => Promise<TransactionReceipt>;
}

const SLOW_WALLET = 30_000;

/**
 * Runs one wallet action at a time and reports it in plain words. What was sent is remembered under `slot`, so a reload
 * waits for the same transaction and the buttons stay blocked until its result is known.
 */
export function useAction(slot: string, onDone?: (receipt?: TransactionReceipt) => Promise<void> | void) {
  const [status, setStatus] = useState<Status>({ busy: false });
  const [checks, setChecks] = useState(0);
  const running = useRef(false);

  async function wait(sent: Pending) {
    setStatus({ busy: true, message: `${sent.label}: sent. Waiting for BSC testnet, usually a few seconds.`, hash: sent.hash });
    try {
      const receipt = await settled(sent.hash, sent.sentAt);
      pending.clear(slot);
      return receipt;
    } catch (error) {
      if (!(error instanceof StillWaiting)) pending.clear(slot);
      throw error;
    }
  }

  async function guard(work: () => Promise<string>) {
    if (running.current) return;
    running.current = true;
    try {
      setStatus({ busy: false, message: await work() });
    } catch (error) {
      if (error instanceof StillWaiting) {
        setStatus({
          busy: true,
          failed: true,
          message: "It was sent, but BSC testnet has not confirmed it yet. Do not send it again.",
          hash: pending.get(slot)?.hash,
          checkAgain: () => setChecks((count) => count + 1),
        });
      } else {
        setStatus({ busy: false, failed: true, message: explain(error) });
      }
    } finally {
      running.current = false;
    }
  }

  const resume = useEffectEvent(() => {
    const sent = pending.get(slot);
    if (!sent) {
      // Another account, or nothing left to wait for: a message about the last one would block the buttons.
      if (!running.current) setStatus({ busy: false });
      return;
    }
    void guard(async () => {
      await onDone?.(await wait(sent));
      return `${sent.label}: done`;
    });
  });
  useEffect(() => {
    const timer = setTimeout(resume);
    return () => clearTimeout(timer);
  }, [slot, checks]);

  async function run(label: string, action: (step: Step) => Promise<string | void>) {
    const report = (message: string) => setStatus({ busy: true, message });
    const send: Step["send"] = async (write, ask = "Confirm it in your wallet.", name = label) => {
      report(ask);
      const slow = setTimeout(() => report("Your wallet has not answered yet. Open it, and confirm or refuse there."), SLOW_WALLET);
      let hash: Hex;
      try {
        hash = await write();
      } finally {
        clearTimeout(slow);
      }
      const sent = { hash, label: name, sentAt: Date.now() };
      pending.set(slot, sent);
      return wait(sent);
    };
    await guard(async () => {
      report(`${label}…`);
      return (await action({ report, send })) ?? `${label}: done`;
    });
    // Also after a failure: the sale may have moved on, which is often why it failed.
    await onDone?.();
  }

  return { status, run };
}
