import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { isAddress, zeroAddress, type Address } from "viem";
import { connect, FACTORY, listSales } from "./chain.ts";
import { CreateSale } from "./CreateSale.tsx";
import { Crowd } from "./Crowd.tsx";
import { HowItWorks, Limits } from "./HowItWorks.tsx";
import { SalePanel } from "./SalePanel.tsx";
import { Timeline } from "./Timeline.tsx";
import { useScrollRefresh, useSmoothScroll } from "./scroll.ts";
import { useSale } from "./useSale.ts";

// The identity library is heavy, so the practice round arrives after the headline.
const TryVeto = lazy(() => import("./TryVeto.tsx").then((module) => ({ default: module.TryVeto })));

const saleFromUrl = () => {
  const value = new URLSearchParams(location.search).get("sale");
  return value && isAddress(value) ? value : undefined;
};

export function App() {
  const [account, setAccount] = useState<Address>();
  const [connectError, setConnectError] = useState<string>();
  const [selected, setSelected] = useState(saleFromUrl);
  const [sales, setSales] = useState<readonly Address[]>([]);
  const [listFailed, setListFailed] = useState(false);
  const address = selected ?? sales[0];
  const { sale, error, refresh } = useSale(address, account);
  useSmoothScroll();
  useScrollRefresh();

  const loadSales = useCallback(() => {
    if (FACTORY === zeroAddress) return;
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

  function open(address: Address) {
    history.pushState(null, "", `?sale=${address}`);
    setSelected(address);
  }

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <a className="brand" href="/">
          <img src="/brand/mark.svg" alt="" width="28" height="28" />
          Blackball
        </a>
        <nav aria-label="Page">
          <a href="#how">How it works</a>
          <a href="#limits">What stays public</a>
          <a href="#sales">Sales</a>
        </nav>
        <button
          className="quiet"
          onClick={() =>
            connect().then(setAccount, (e: unknown) => setConnectError(e instanceof Error ? e.message : "Failed."))
          }
        >
          {account ? `${account.slice(0, 6)}…${account.slice(-4)}` : "Connect wallet"}
        </button>
      </header>
      {connectError && !account && (
        <p className="status failed banner" role="alert">
          {connectError} The practice round works without one.
        </p>
      )}

      <main id="main">
        <div className="hero">
          <Crowd />
          <div className="hero-inner">
            <div className="hero-copy">
              <h1>
                <span>Veto the creator.</span> <span>Stay one of the crowd.</span>
              </h1>
              <p>
                Blackball lets the backers of a Flap token launch block the creator's tax payouts without anyone
                learning who voted against them.
              </p>
              <div className="actions">
                <a className="button" href="#try">
                  Try a practice veto
                </a>
                <a href="https://github.com/irham3/blackball">Read the code</a>
              </div>
            </div>
            <Timeline />
          </div>
        </div>

        <Suspense fallback={<div id="try" className="try try-wait" />}>
          <TryVeto />
        </Suspense>

        <HowItWorks />

        <section id="sales" aria-labelledby="sales-title">
          <h2 id="sales-title">Sales</h2>
          {FACTORY === zeroAddress ? (
            <div className="notice">
              <h3>No live sale yet</h3>
              <p>
                The contracts pass their tests against Flap's Portal on a fork of BSC testnet. They are not deployed to
                the public testnet, so there is nothing to buy here yet.
              </p>
            </div>
          ) : (
            <div className="sales">
              <div>
                {error && (
                  <div className="notice" role="alert">
                    <p className="warning">{error}</p>
                    <div className="actions">
                      <button className="quiet" onClick={() => void refresh()}>
                        Try again
                      </button>
                      {selected && sales[0] && selected !== sales[0] && (
                        <button className="quiet" onClick={() => open(sales[0]!)}>
                          Show the latest sale
                        </button>
                      )}
                    </div>
                  </div>
                )}
                {sale && <SalePanel key={`${sale.address}-${account}`} sale={sale} account={account} refresh={refresh} />}
                {!sale && !error && address && <div className="skeleton" role="status" aria-label="Reading the sale" />}
                {!address && !listFailed && <p className="notice">No sales yet. Create the first one.</p>}
              </div>
              <aside>
                {listFailed && (
                  <div className="notice" role="alert">
                    <p className="warning">Could not read the list of sales.</p>
                    <button className="quiet" onClick={loadSales}>
                      Try again
                    </button>
                  </div>
                )}
                {sales.length > 0 && (
                  <nav aria-label="Recent sales">
                    <p className="muted">Recent sales, newest first</p>
                    <ul>
                      {sales.map((item) => (
                        <li key={item}>
                          <button
                            className="link"
                            aria-current={item === sale?.address ? "true" : undefined}
                            onClick={() => open(item)}
                          >
                            {item.slice(0, 8)}…{item.slice(-6)}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </nav>
                )}
                <CreateSale account={account} onCreated={open} />
              </aside>
            </div>
          )}
        </section>

        <Limits />
      </main>

      <footer>
        <img src="/brand/lockup-dark.svg" alt="Blackball" width="137" height="32" />
        <p>Built on Flap Pool Launch and Semaphore. BSC testnet, chain 97. Test tokens have no value.</p>
      </footer>
    </>
  );
}
