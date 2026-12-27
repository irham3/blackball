import { useCallback, useEffect, useState, type ReactNode } from "react";
import { formatEther, parseEther, type Address } from "viem";
import { hasWallet, listSales } from "./chain.ts";
import { CreateSale } from "./CreateSale.tsx";
import { DESK, saleLink } from "./route.ts";
import { SalePanel } from "./SalePanel.tsx";
import { FAUCET, short, WALLET_INSTALL } from "./shared.tsx";
import { useSale } from "./useSale.ts";
import { useWallet } from "./useWallet.ts";

/** Enough for any single step. The last ticket costs the most, because it launches the token. */
const GAS_FOR_A_STEP = parseEther("0.0007");

/** Every live sale, and the forms that write to the chain. */
export default function Desk() {
  const wallet = useWallet();
  const { account, connect } = wallet;
  const [link, setLink] = useState(() => saleLink());
  const [sales, setSales] = useState<readonly Address[]>();
  const [listFailed, setListFailed] = useState(false);
  const selected = link.sale;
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
    const back = () => setLink(saleLink());
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);

  function open(next: Address) {
    history.pushState(null, "", `${DESK}?sale=${next}`);
    setLink({ sale: next, broken: false });
  }

  return (
    <section className="desk" id="sales">
      <div className="title">
        <h1>Sales on BSC testnet</h1>
        <div className="wallet">
          <a className="btn line" href="/#example">
            Try it without a wallet
          </a>
          {account ? (
            <>
              <code className="account">
                {short(account)}
                {wallet.balance !== undefined && `, ${Number(formatEther(wallet.balance)).toFixed(4)} tBNB`}
              </code>
              <button className="btn line" onClick={wallet.disconnect}>
                Disconnect
              </button>
            </>
          ) : (
            <button className="btn" onClick={connect}>
              Connect wallet
            </button>
          )}
        </div>
      </div>
      {link.broken && (
        <Notice text="This sale link is not complete, so it names no sale. Below is the latest one. Ask for the link again to see the right sale." />
      )}
      <WalletNotice wallet={wallet} />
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
        {sale && <SalePanel key={`${sale.address}-${account}`} sale={sale} account={account} connect={connect} refresh={refresh} />}
        {!sale && !error && !listFailed && (address || !sales) && (
          <div className="skeleton" role="status" aria-label="Reading the sale" />
        )}
        {listFailed && (
          <div className="panel" role="alert">
            <p>BSC testnet did not answer, so the list of sales is missing.</p>
            <div className="actions">
              <button className="btn" onClick={loadSales}>
                Try again
              </button>
            </div>
          </div>
        )}
        {sales?.length === 0 && !address && <p className="panel">No sales yet. Create the first one.</p>}
      </div>
      <aside>
        <CreateSale account={account} connect={connect} onCreated={open} />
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

function Notice({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="notice" role="alert">
      <p>{text}</p>
      {children}
    </div>
  );
}

/** The one thing that stands between this wallet and a transaction, and the button that fixes it. */
function WalletNotice({ wallet }: { wallet: ReturnType<typeof useWallet> }) {
  const { account, balance, error, wrongNetwork, switchNetwork } = wallet;
  if (error && !hasWallet()) {
    return (
      <Notice text="This browser has no wallet yet. Install one, then reload this page, or use the example sale, which needs none.">
        <a className="btn" href={WALLET_INSTALL}>
          Get MetaMask
        </a>
      </Notice>
    );
  }
  if (wrongNetwork) {
    return (
      <Notice text="Your wallet is on another network. These sales are on BSC testnet, where the money is free and worth nothing.">
        <button className="btn" onClick={switchNetwork}>
          Switch to BSC testnet
        </button>
      </Notice>
    );
  }
  if (error) return <Notice text={error} />;
  if (account && balance !== undefined && balance < GAS_FOR_A_STEP) {
    return (
      <Notice text="This wallet has almost no tBNB, which pays the network fee. It is free, and this note goes away once it arrives.">
        <a className="btn" href={FAUCET}>
          Get free tBNB
        </a>
      </Notice>
    );
  }
  return null;
}
