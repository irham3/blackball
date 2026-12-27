import { useCallback, useEffect, useState } from "react";
import { zeroAddress, type Address } from "viem";
import { launcherAbi } from "./abi.ts";
import { isSale, publicClient } from "./chain.ts";
import { short } from "./shared.tsx";
import { currencyOf, taxAbi, usdAbi } from "./flap.ts";
import { useInOrder } from "./useInOrder.ts";

/** Tax that trades have paid but nobody has sent on to the sale yet. */
async function readWaitingTax(token: Address) {
  const processor = await publicClient.readContract({ address: token, abi: taxAbi, functionName: "taxProcessor" });
  const amount = await publicClient.readContract({ address: processor, abi: taxAbi, functionName: "marketQuoteBalance" });
  return { processor, amount };
}

class UnknownSale extends Error {}

async function readSale(address: Address, account: Address | undefined) {
  // A link can carry any address. Only our factory's sales get buttons that send money.
  if (!(await isSale(address))) throw new UnknownSale();
  const c = { address, abi: launcherAbi } as const;
  const [name, symbol, creator, ticketPrice, ticketCount, sold, vetoesNeeded, saleDeadline, vetoWindow, launched, token, payoutCount, reserved, creatorOwed, quoteToken] =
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
        { ...c, functionName: "quoteToken" },
      ],
    });
  const native = quoteToken === zeroAddress;
  const [balance, block, payout, waitingTax, tokens, mine] = await Promise.all([
    native
      ? publicClient.getBalance({ address })
      : publicClient.readContract({ address: quoteToken, abi: usdAbi, functionName: "balanceOf", args: [address] }),
    publicClient.getBlock(),
    payoutCount > 0n ? publicClient.readContract({ ...c, functionName: "payouts", args: [payoutCount] }) : undefined,
    launched ? readWaitingTax(token) : undefined,
    launched && account ? publicClient.readContract({ address: token, abi: usdAbi, functionName: "balanceOf", args: [account] }) : 0n,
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
    account,
    name,
    symbol,
    creator,
    quoteToken,
    unit: currencyOf(quoteToken)?.unit ?? "tokens",
    waitingTax,
    /** The launched token this wallet holds. */
    tokens,
    readAt: Date.now(),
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
  const [failure, setFailure] = useState<{ address: Address; message: string }>();
  const inOrder = useInOrder();
  const refresh = useCallback(async () => {
    if (!address) return;
    const newest = inOrder();
    try {
      const next = await readSale(address, account);
      if (!newest()) return;
      setSale(next);
      setFailure(undefined);
    } catch (error) {
      if (!newest()) return;
      const message =
        error instanceof UnknownSale
          ? `${short(address)} is not a Blackball sale. Check the link.`
          : "BSC testnet did not answer, so this sale may be out of date. The page keeps trying.";
      setFailure({ address, message });
    }
  }, [address, account, inOrder]);

  useEffect(() => {
    const first = setTimeout(() => void refresh());
    const timer = setInterval(() => void refresh(), 8000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [refresh]);

  const error = failure?.address === address ? failure?.message : undefined;
  // Never show another sale, or another account's tickets, than the one asked for.
  return { sale: sale?.address === address && sale?.account === account ? sale : undefined, error, refresh };
}
