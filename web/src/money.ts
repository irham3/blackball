import type { Address } from "viem";
import { publicClient, wallet } from "./chain.ts";
import { TEST_USD, usdAbi } from "./flap.ts";
import type { Step } from "./useAction.ts";

/** Test USD is free on testnet, so the app mints what is missing. */
export async function mintUsd(send: Step["send"], account: Address, amount: bigint) {
  const usd = { address: TEST_USD, abi: usdAbi } as const;
  const balance = await publicClient.readContract({ ...usd, functionName: "balanceOf", args: [account] });
  if (balance >= amount) return;
  await send(async () =>
    (await wallet()).writeContract({ ...usd, account, functionName: "mint", args: [account, amount - balance] }),
    "Confirm the free test USD in your wallet.",
    "Free test USD",
  );
}

/** Lets `spender` take exactly `amount`, and asks nothing when it already can. */
export async function spendable(send: Step["send"], token: Address, account: Address, spender: Address, amount: bigint) {
  const erc = { address: token, abi: usdAbi } as const;
  const allowance = await publicClient.readContract({ ...erc, functionName: "allowance", args: [account, spender] });
  if (allowance >= amount) return;
  await send(
    async () => (await wallet()).writeContract({ ...erc, account, functionName: "approve", args: [spender, amount] }),
    "Allow this one payment in your wallet. It covers exactly this amount.",
    "Payment allowed",
  );
}
