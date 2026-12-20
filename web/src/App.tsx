import Lenis from "lenis";
import { useEffect, useState } from "react";
import { isAddress, zeroAddress, type Address } from "viem";
import { BallotBox } from "./BallotBox.tsx";
import { connect, FACTORY, listSales } from "./chain.ts";
import { CreateSale } from "./CreateSale.tsx";
import { HowItWorks, Limits } from "./HowItWorks.tsx";
import { SalePanel } from "./SalePanel.tsx";
import { useSale } from "./useSale.ts";

const saleFromUrl = () => {
  const value = new URLSearchParams(location.search).get("sale");
  return value && isAddress(value) ? value : undefined;
};

export function App() {
  const [account, setAccount] = useState<Address>();
  const [connectError, setConnectError] = useState<string>();
  const [selected, setSelected] = useState(saleFromUrl);
  const [sales, setSales] = useState<readonly Address[]>([]);
  const { sale, error, refresh } = useSale(selected ?? sales.at(-1), account);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ autoRaf: true, anchors: true });
    return () => lenis.destroy();
  }, []);

  useEffect(() => {
    if (FACTORY !== zeroAddress) listSales().then(setSales, () => setSales([]));
  }, [selected]);

  useEffect(() => {
    window.ethereum?.on("accountsChanged", (accounts) => setAccount(accounts[0]));
  }, []);

  function open(address: Address) {
    history.pushState(null, "", `?sale=${address}`);
    setSelected(address);
  }

  const payout = sale?.payout && !sale.payout.settled ? sale.payout : undefined;

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <a className="brand" href="/">
          <span className="ball black" aria-hidden="true" />
          Blackball
        </a>
        <nav aria-label="Page">
          <a href="#how">How it works</a>
          <a href="#limits">What stays public</a>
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
          {connectError}
        </p>
      )}

      <main id="main">
        <div className="hero">
          <div>
            <h1>Back a token launch. Veto its creator without showing your face.</h1>
            <p>
              Blackball lets the backers of a Flap token launch block the creator's tax payouts without anyone learning
              who voted against them.
            </p>
            <div className="actions">
              <a className="button" href="#sales">
                See the sale
              </a>
              <a href="#how">How the veto works</a>
            </div>
          </div>
          <BallotBox
            total={sale?.ticketCount ?? 30}
            sold={sale?.sold ?? 30}
            vetoes={sale ? (payout?.vetoes ?? 0) : 9}
            needed={sale?.vetoesNeeded ?? 9}
            caption={
              sale
                ? `${sale.name}: ${sale.sold} of ${sale.ticketCount} tickets sold${payout ? `, ${payout.vetoes} black balls of ${sale.vetoesNeeded} needed` : ""}.`
                : "An example: 30 tickets, 9 black balls block the payout. Which tickets dropped them is unknown."
            }
          />
        </div>

        <div id="sales" className="sales">
          {FACTORY === zeroAddress && <p className="warning">No factory is configured. Set VITE_FACTORY and rebuild.</p>}
          {error && <p className="warning">{error}</p>}
          {sale && <SalePanel key={`${sale.address}-${account}`} sale={sale} account={account} refresh={refresh} />}
          <aside>
            {sales.length > 0 && (
              <nav aria-label="Sales">
                <h2>Sales</h2>
                <ul>
                  {[...sales].reverse().map((address) => (
                    <li key={address}>
                      <button
                        className="link"
                        aria-current={address === sale?.address ? "true" : undefined}
                        onClick={() => open(address)}
                      >
                        {address.slice(0, 8)}…{address.slice(-6)}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            <CreateSale account={account} onCreated={open} />
          </aside>
        </div>

        <HowItWorks />
        <Limits />
      </main>

      <footer>
        <p>Built on Flap Pool Launch and Semaphore. BSC testnet, chain 97. Test tokens have no value.</p>
      </footer>
    </>
  );
}
