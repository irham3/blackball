import { useCallback, useEffect, useState } from "react";
import { parseEther, type Address } from "viem";
import { connect, hasWallet, listSales, publicClient } from "./chain.ts";
import { CreateSale } from "./CreateSale.tsx";
import { saleFromUrl } from "./route.ts";
import { SalePanel } from "./SalePanel.tsx";
import { FAUCET, short, WALLET_INSTALL } from "./shared.tsx";
import { useSale } from "./useSale.ts";

/** Enough for any single step. The last ticket costs the most, because it launches the token. */
const GAS_FOR_A_STEP = parseEther("0.0007");

/** Whether the connected wallet is too low on tBNB to do anything. Checked again while it is. */
function useNeedsGas(account: Address | undefined) {
  const [low, setLow] = useState<Address>();
  useEffect(() => {
    if (!account) return;
    let timer = 0;
    const check = () =>
      publicClient.getBalance({ address: account }).then(
        (balance) => {
          const needs = balance < GAS_FOR_A_STEP;
          setLow(needs ? account : undefined);
          if (needs) timer = window.setTimeout(check, 8000);
        },
        () => undefined,
      );
    void check();
    return () => clearTimeout(timer);
  }, [account]);
  return account !== undefined && low === account;
}

/** Every live sale, and the forms that write to the chain. */
export default function Desk() {
  const [account, setAccount] = useState<Address>();
  const [connectError, setConnectError] = useState<string>();
  const [selected, setSelected] = useState(saleFromUrl);
  const [sales, setSales] = useState<readonly Address[]>();
  const [listFailed, setListFailed] = useState(false);
  const address = selected ?? sales?.[0];
  const { sale, error, refresh } = useSale(address, account);
  const needsGas = useNeedsGas(account);
  const connectWallet = () =>
    void connect().then(
      (next) => {
        setAccount(next);
        setConnectError(undefined);
      },
      (e: unknown) => setConnectError(e instanceof Error ? e.message.split("\n")[0] : "The wallet did not answer."),
    );

  const loadSales = useCallback(() => {
    listSales().then(
      (found) => {
        setSales(found);
        setListFailed(false);
      },
      () => setListFailed(true),
    );
  }, []);

  useEffect(loadSales, [loadSales, selected]);

  useEffect(() => {
    const back = () => setSelected(saleFromUrl());
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);

  useEffect(() => {
    window.ethereum?.on("accountsChanged", (accounts) => setAccount(accounts[0]));
  }, []);

  function open(next: Address) {
    history.pushState(null, "", `?sale=${next}#desk`);
    setSelected(next);
  }

  return (
    <section className="desk" id="sales">
      <div className="title">
        <h1>Sales on BSC testnet</h1>
        <div className="wallet">
          <a className="btn line" href="#example">
            Try it without a wallet
          </a>
          {account ? (
            <code className="account">{short(account)}</code>
          ) : (
            <button className="btn" onClick={connectWallet}>
              Connect wallet
            </button>
          )}
        </div>
      </div>
      {connectError && !account && (
        <div className="notice" role="alert">
          <p>
            {hasWallet()
              ? connectError
              : "This browser has no wallet yet. Install one, then reload this page, or use the example sale, which needs none."}
          </p>
          {!hasWallet() && (
            <a className="btn" href={WALLET_INSTALL}>
              Get MetaMask
            </a>
          )}
        </div>
      )}
      {needsGas && (
        <div className="notice" role="status">
          <p>This wallet has almost no tBNB, which pays the network fee. It is free, and this note goes away once it arrives.</p>
          <a className="btn" href={FAUCET}>
            Get free tBNB
          </a>
        </div>
      )}
      <div className="live">
        {error && (
          <div className="panel" role="alert">
            <p>{error}</p>
            <div className="pair">
              <button className="btn" onClick={() => void refresh()}>
                Try again
              </button>
              {selected && sales?.[0] && selected !== sales[0] && (
                <button className="btn line" onClick={() => open(sales[0])}>
                  Show the latest sale
                </button>
              )}
            </div>
          </div>
        )}
        {sale && <SalePanel key={`${sale.address}-${account}`} sale={sale} account={account} connect={connectWallet} refresh={refresh} />}
        {!sale && !error && !listFailed && (address || !sales) && (
          <div className="skeleton" role="status" aria-label="Reading the sale" />
        )}
        {sales?.length === 0 && !address && <p className="panel">No sales yet. Create the first one.</p>}
      </div>
      <aside>
        {listFailed && (
          <div className="panel" role="alert">
            <p>Could not read the list of sales.</p>
            <button className="btn" onClick={loadSales}>
              Try again
            </button>
          </div>
        )}
        <CreateSale account={account} connect={connectWallet} onCreated={open} />
        {sales && sales.length > 0 && (
          <nav aria-label="Recent sales" className="recent">
            <h2>Recent sales</h2>
            <ul>
              {sales.map((item) => (
                <li key={item}>
                  <button aria-current={item === sale?.address ? "true" : undefined} onClick={() => open(item)}>
                    {item.slice(0, 8)}…{item.slice(-6)}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </aside>
    </section>
  );
}
