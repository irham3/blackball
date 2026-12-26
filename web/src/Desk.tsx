import { useCallback, useEffect, useState } from "react";
import type { Address } from "viem";
import { connect, listSales } from "./chain.ts";
import { CreateSale } from "./CreateSale.tsx";
import { ExampleSale } from "./ExampleSale.tsx";
import { saleFromUrl } from "./route.ts";
import { SalePanel } from "./SalePanel.tsx";
import { useSale } from "./useSale.ts";

/** Everything that touches the chain. */
export default function Desk() {
  const [example, setExample] = useState(false);
  return (
    <section className="desk" id="sales">
      {example ? <ExampleSale onLeave={() => setExample(false)} /> : <LiveDesk onExample={() => setExample(true)} />}
    </section>
  );
}

function LiveDesk({ onExample }: { onExample: () => void }) {
  const [account, setAccount] = useState<Address>();
  const [connectError, setConnectError] = useState<string>();
  const [selected, setSelected] = useState(saleFromUrl);
  const [sales, setSales] = useState<readonly Address[]>();
  const [listFailed, setListFailed] = useState(false);
  const address = selected ?? sales?.[0];
  const { sale, error, refresh } = useSale(address, account);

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
    <>
      <div className="head">
        <h1>Sales on BSC testnet</h1>
        <div className="wallet">
          <button
            className="slip dark"
            onClick={() =>
              connect().then(setAccount, (e: unknown) => setConnectError(e instanceof Error ? e.message : "Failed."))
            }
          >
            {account ? `${account.slice(0, 6)}…${account.slice(-4)}` : "Connect wallet"}
          </button>
          <button className="slip" onClick={onExample}>
            Try an example without a wallet
          </button>
          {connectError && !account && (
            <p className="status failed" role="alert">
              {connectError} The practice vote on the first page works without one.
            </p>
          )}
        </div>
      </div>
      <div className="live">
        {error && (
          <div className="sheet" role="alert">
            <p>{error}</p>
            <div className="pair">
              <button className="slip dark" onClick={() => void refresh()}>
                Try again
              </button>
              {selected && sales?.[0] && selected !== sales[0] && (
                <button className="slip" onClick={() => open(sales[0])}>
                  Show the latest sale
                </button>
              )}
            </div>
          </div>
        )}
        {sale && <SalePanel key={`${sale.address}-${account}`} sale={sale} account={account} refresh={refresh} />}
        {!sale && !error && !listFailed && (address || !sales) && <div className="skeleton" role="status" aria-label="Reading the sale" />}
        {sales?.length === 0 && !address && <p className="sheet">No sales yet. Create the first one below</p>}
      </div>
      <aside>
        {listFailed && (
          <div className="sheet" role="alert">
            <p>Could not read the list of sales.</p>
            <button className="slip dark" onClick={loadSales}>
              Try again
            </button>
          </div>
        )}
        <CreateSale account={account} onCreated={open} />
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
    </>
  );
}
