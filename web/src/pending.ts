import { isHash, type Hex } from "viem";
import { longMemory } from "./memory.ts";

/** A transaction that was sent but whose result this page has not seen yet. */
export interface Pending {
  hash: Hex;
  label: string;
  sentAt: number;
}

const key = (slot: string) => `blackball.pending.${slot}`;

/** Storage can hold anything, so only a complete record counts. */
export function readPending(text: string | undefined): Pending | undefined {
  if (!text) return undefined;
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== "object" || value === null) return undefined;
    if (!("hash" in value && "label" in value && "sentAt" in value)) return undefined;
    const { hash, label, sentAt } = value;
    if (typeof hash !== "string" || !isHash(hash) || typeof label !== "string" || typeof sentAt !== "number") return undefined;
    return { hash, label, sentAt };
  } catch {
    // Not a record of ours: there is nothing to resume.
    return undefined;
  }
}

export const pending = {
  get: (slot: string) => readPending(longMemory.get(key(slot))),
  set: (slot: string, value: Pending) => longMemory.set(key(slot), JSON.stringify(value)),
  clear: (slot: string) => longMemory.remove(key(slot)),
};
