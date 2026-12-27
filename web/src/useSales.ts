import { useCallback, useEffect, useState } from "react";
import type { Address } from "viem";
import { launcherAbi } from "./abi.ts";
import { listSales, publicClient } from "./chain.ts";
import { useInOrder } from "./useInOrder.ts";

const EVERY = 20_000;

/** The latest twenty sales, with enough of each to choose one. */
async function readSales(account: Address | undefined) {
  const [addresses, block] = await Promise.all([listSales(), publicClient.getBlock()]);
  return Promise.all(
    addresses.map(async (address) => {
      const c = { address, abi: launcherAbi } as const;
      const [name, count, sold, deadline, launched, payouts] = await publicClient.multicall({
        allowFailure: false,
        contracts: [
          { ...c, functionName: "name" },
          { ...c, functionName: "ticketCount" },
          { ...c, functionName: "sold" },
          { ...c, functionName: "saleDeadline" },
          { ...c, functionName: "launched" },
          { ...c, functionName: "payoutCount" },
        ],
      });
      const [held, payout] = await Promise.all([
        account ? publicClient.readContract({ ...c, functionName: "tickets", args: [account] }) : 0,
        payouts > 0n ? publicClient.readContract({ ...c, functionName: "payouts", args: [payouts] }) : undefined,
      ]);
      const now = block.timestamp;
      const buying = !launched && now < deadline;
      const [, voteUntil = 0n, , settled = true] = payout ?? [];
      const state = buying
        ? `${count - sold} of ${count} tickets left`
        : !launched
          ? "Did not fill, refunds open"
          : settled
            ? "Launched"
            : now < voteUntil
              ? "Vote open now"
              : "Vote closed, ready to settle";
      return { address, name, held, buying, voting: !settled && now < voteUntil, state };
    }),
  );
}

export type SaleSummary = Awaited<ReturnType<typeof readSales>>[number];

export function useSales(account: Address | undefined) {
  const [read, setRead] = useState<{ account: Address | undefined; sales: SaleSummary[] }>();
  const [failed, setFailed] = useState(false);
  const inOrder = useInOrder();
  const refresh = useCallback(async () => {
    const newest = inOrder();
    try {
      const sales = await readSales(account);
      if (!newest()) return;
      setRead({ account, sales });
      setFailed(false);
    } catch (error) {
      console.warn(error);
      setFailed(true);
    }
  }, [account, inOrder]);
  useEffect(() => {
    const first = setTimeout(() => void refresh());
    const timer = setInterval(() => void refresh(), EVERY);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [refresh]);
  // Tickets of another account are never shown, but the sales themselves are the same for everyone.
  const sales = read?.account === account ? read?.sales : read?.sales.map((sale) => ({ ...sale, held: 0 }));
  return { sales, ofAccount: read?.account === account, failed, refresh };
}
