import { concatHex, keccak256, numberToHex, type Address, type Hex } from "viem";

/** Signed once per sale. The signature never leaves the browser and recovers every ticket's secret. */
export const identityMessage = (chainId: number, launcher: Address) =>
  `Blackball ticket secret\n\nChain: ${chainId}\nSale: ${launcher}\n\nOnly sign this on the Blackball app. Anyone holding this signature can veto with your tickets.`;

export async function ticketIdentity(signature: Hex, index: number) {
  const { Identity } = await import("@semaphore-protocol/identity");
  return new Identity(keccak256(concatHex([signature, numberToHex(index, { size: 4 })])));
}
