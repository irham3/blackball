import { useCallback, useEffect, useState } from "react";
import type { Address } from "viem";
import { launcherAbi } from "./abi.ts";
import { publicClient } from "./chain.ts";

async function readSale(address: Address, account: Address | undefined) {
  const c = { address, abi: launcherAbi } as const;
  const [name, symbol, creator, ticketPrice, ticketCount, sold, vetoesNeeded, saleDeadline, vetoWindow, launched, token, payoutCount, reserved, creatorOwed] =
    await publicClient.multicall({
      allowFailure: false,
      contracts: [
        { ...c, functionName: "name" },
        { ...c, functionName: "symbol" },
        { ...c, functionName: "creator" },
        { ...c, functionName: "ticketPrice" },
        { ...c, functionName: "ticketCount" },
        { ...c, functionName: "sold" },
        { ...c, functionName: "vetoesNeeded" },
        { ...c, functionName: "saleDeadline" },
        { ...c, functionName: "vetoWindow" },
        { ...c, functionName: "launched" },
        { ...c, functionName: "token" },
        { ...c, functionName: "payoutCount" },
        { ...c, functionName: "reserved" },
        { ...c, functionName: "creatorOwed" },
      ],
    });
  const [balance, block, payout, mine] = await Promise.all([
    publicClient.getBalance({ address }),
    publicClient.getBlock(),
    payoutCount > 0n ? publicClient.readContract({ ...c, functionName: "payouts", args: [payoutCount] }) : undefined,
    account
      ? publicClient.multicall({
          allowFailure: false,
          contracts: [
            { ...c, functionName: "tickets", args: [account] },
            { ...c, functionName: "tokensClaimed", args: [account] },
            { ...c, functionName: "vetoShareOf", args: [account] },
          ],
        })
      : undefined,
  ]);
  return {
    address,
    name,
    symbol,
    creator,
    ticketPrice,
    ticketCount,
    sold,
    vetoesNeeded,
    saleDeadline,
    vetoWindow,
    launched,
    token,
    reserved,
    creatorOwed,
    now: block.timestamp,
    available: launched ? balance - reserved : 0n,
    payout: payout && { id: payoutCount, amount: payout[0], deadline: payout[1], vetoes: payout[2], settled: payout[3] },
    mine: mine && { tickets: mine[0], tokensClaimed: mine[1], vetoShare: mine[2] },
  };
}

export type Sale = Awaited<ReturnType<typeof readSale>>;

/** Live state of one sale, polled while the page is open. */
export function useSale(address: Address | undefined, account: Address | undefined) {
  const [sale, setSale] = useState<Sale>();
  const [error, setError] = useState<string>();
  const refresh = useCallback(async () => {
    if (!address) return;
    try {
      setSale(await readSale(address, account));
      setError(undefined);
    } catch {
      setError("Could not read this sale. Check the address and that you are on BSC testnet.");
    }
  }, [address, account]);

  useEffect(() => {
    const first = setTimeout(() => void refresh());
    const timer = setInterval(() => void refresh(), 8000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [refresh]);

  return { sale, error, refresh };
}
