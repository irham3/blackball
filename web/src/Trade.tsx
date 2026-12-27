import { useState, type FormEvent } from "react";
import { formatEther, parseEther, zeroAddress, type Address } from "viem";
import { checked, publicClient, wallet } from "./chain.ts";
import { PlainError } from "./errors.ts";
import { ROUTER, routerAbi, usdAbi } from "./flap.ts";
import { mintUsd, spendable } from "./money.ts";
import type { Sale } from "./useSale.ts";
import { useAction, type Step } from "./useAction.ts";
import { StatusLine } from "./StatusLine.tsx";

/** Least the trade may return: 3% tax, plus room for a price that moves while the wallet is open. */
const afterSlippage = (amount: bigint) => (amount * 85n) / 100n;
/** By the chain's own clock, because a computer's clock can be wrong. */
const inTenMinutes = async () => (await publicClient.getBlock()).timestamp + 600n;

/** Buys or sells the launched token in its own pool, which is what fills the creator's tax. */
export function Trade({ sale, account, main, refresh }: { sale: Sale; account: Address; main: boolean; refresh: () => Promise<void> }) {
  const { status, run } = useAction(`${sale.address}.${account}.trade`, refresh);
  const [bought, setBought] = useState(false);
  const native = sale.quoteToken === zeroAddress;
  const [amount, setAmount] = useState(native ? "0.01" : "300");
  const router = { address: ROUTER, abi: routerAbi } as const;

  const quoteSide = () => (native ? publicClient.readContract({ ...router, functionName: "WETH" }) : Promise.resolve(sale.quoteToken));
  async function expected(value: bigint, path: Address[]) {
    const amounts = await publicClient.readContract({ ...router, functionName: "getAmountsOut", args: [value, path] });
    return afterSlippage(amounts.at(-1)!);
  }

  async function buy({ send }: Step) {
    const value = parseEther(amount);
    const path = [await quoteSide(), sale.token];
    const least = await expected(value, path);
    if (!native) {
      await mintUsd(send, account, value);
      await spendable(send, sale.quoteToken, account, ROUTER, value);
    }
    const deadline = await inTenMinutes();
    const order = { ...router, account } as const;
    await send(async () => {
      if (native) {
        const swap = { ...order, functionName: "swapExactETHForTokensSupportingFeeOnTransferTokens", args: [least, path, account, deadline], value } as const;
        const { request } = await checked(() => publicClient.simulateContract(swap));
        return (await wallet()).writeContract(request);
      }
      const swap = { ...order, functionName: "swapExactTokensForTokensSupportingFeeOnTransferTokens", args: [value, least, path, account, deadline] } as const;
      const { request } = await checked(() => publicClient.simulateContract(swap));
      return (await wallet()).writeContract(request);
    });
    setBought(true);
  }

  async function sellAll({ send }: Step) {
    const value = await publicClient.readContract({ address: sale.token, abi: usdAbi, functionName: "balanceOf", args: [account] });
    if (value === 0n) throw new PlainError(`This wallet holds no ${sale.symbol}. Claim or buy some first.`);
    const path = [sale.token, await quoteSide()];
    const least = await expected(value, path);
    await spendable(send, sale.token, account, ROUTER, value);
    const deadline = await inTenMinutes();
    const order = { ...router, account, args: [value, least, path, account, deadline] } as const;
    const functionName = native ? "swapExactTokensForETHSupportingFeeOnTransferTokens" : "swapExactTokensForTokensSupportingFeeOnTransferTokens";
    await send(async () => {
      const { request } = await checked(() => publicClient.simulateContract({ ...order, functionName }));
      return (await wallet()).writeContract(request);
    });
    setBought(false);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void run(`Buying ${sale.symbol}`, buy);
  }

  return (
    <form className="trade" onSubmit={submit}>
      <h3>Trade {sale.symbol}</h3>
      <label>
        Spend ({sale.unit})
        <input
          inputMode="decimal"
          pattern="(?!0*[.]?0*$)[0-9]{1,6}([.][0-9]{1,18})?"
          title="A number above zero, such as 300"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          autoComplete="off"
          required
        />
      </label>
      <button className={main && !bought ? "btn" : "btn line"} disabled={status.busy}>
        Buy {sale.symbol}
      </button>
      <button type="button" className={main && bought ? "btn" : "btn line"} disabled={status.busy} onClick={() => run(`Selling ${sale.symbol}`, sellAll)}>
        Sell all my {sale.symbol}
        {sale.tokens > 0n && ` (${Number(formatEther(sale.tokens)).toLocaleString("en", { maximumFractionDigits: 0 })})`}
      </button>
      <p className="muted">
        Every trade pays a 3% tax. This sale gets 80% of it, and the rest goes into the trading pool.
        {!native && " The app gives you the test USD."}
      </p>
      <StatusLine status={status} />
    </form>
  );
}
