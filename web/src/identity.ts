import { concatHex, getAddress, keccak256, numberToHex, type Address, type Hex } from "viem";

/**
 * Signed once per sale. The signature never leaves the browser and recovers every ticket's secret, so the text must be
 * the same however the address was written.
 */
export const identityMessage = (chainId: number, launcher: Address) =>
  `Blackball ticket secret\n\nChain: ${chainId}\nSale: ${getAddress(launcher)}\n\nOnly sign this on the Blackball app. Anyone holding this signature can veto with your tickets.`;

export async function ticketIdentity(signature: Hex, index: number) {
  const { Identity } = await import("@semaphore-protocol/identity");
  return new Identity(keccak256(concatHex([signature, numberToHex(index, { size: 4 })])));
}
