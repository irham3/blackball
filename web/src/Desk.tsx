import { useCallback, useEffect, useState, type ReactNode } from "react";
import { formatEther, parseEther } from "viem";
import { hasWallet } from "./chain.ts";
import { CreateSale } from "./CreateSale.tsx";
import { DESK, go, OPEN, page, saleLink } from "./route.ts";
import { SaleList } from "./SaleList.tsx";
import { SalePanel } from "./SalePanel.tsx";
import { FAUCET, FAUCET_BOT, short, WALLET_INSTALL } from "./shared.tsx";
import { useSale } from "./useSale.ts";
import { useSales } from "./useSales.ts";
import { useWallet } from "./useWallet.ts";

/** Enough for any single step. The last ticket costs the most, because it launches the token. */
const GAS_FOR_A_STEP = parseEther("0.0007");

/** Marks an address the page chose itself, so the note about a broken link stays. */
const CHOSEN = "chosen";

const TITLE = { desk: "Buy a ticket and get a vote", mine: "My sales", open: "Open a sale" };
const LEAD = {
  desk: "A ticket buys part of the new token, and a secret vote each time its creator asks for the trade tax. You pay with free test money.",
  mine: "The sales your wallet holds tickets in. One with an open vote comes first.",
  open: "Sell tickets for a new token. Your buyers get a vote each time you ask for the trade tax.",
};

/** The live sales, or the form that opens one. Everything here reads from the chain and writes to it. */
export default function Desk({ view }: { view: "desk" | "mine" | "open" }) {
  const opening = view === "open";
  const mine = view === "mine";
  const wallet = useWallet();
  const { account, connect } = wallet;
  const [link, setLink] = useState(() => saleLink());
  const { sales, ofAccount, failed: listFailed, refresh: loadSales } = useSales(account);
  const { sale, error, refresh } = useSale(view !== "desk" ? undefined : link.sale, account);
  // Without a link, start with a sale that still sells tickets.
  const start = (sales?.find((item) => item.buying) ?? sales?.[0])?.address;

  // The sale to vote on first, then any other this wallet joined.
  const joined = account && ofAccount ? sales?.filter((item) => item.held > 0) : undefined;
  const myNext = (joined?.find((item) => item.voting) ?? joined?.[0])?.address;
  useEffect(() => {
    if (page() !== "mine" || !myNext) return;
    history.replaceState(null, "", `${DESK}?sale=${myNext}`);
    dispatchEvent(new PopStateEvent("popstate"));
  }, [mine, myNext]);

  useEffect(() => {
    const follow = ({ state }: PopStateEvent) =>
      setLink((before) => {
        const next = saleLink();
        return { ...next, broken: next.broken || (before.broken && state === CHOSEN) };
      });
    addEventListener("popstate", follow);
    return () => removeEventListener("popstate", follow);
  }, []);

  // The address names the sale on screen, so a reload or a copied address comes back to the same one.
  useEffect(() => {
    // This view may still be fading out after the visitor left it.
    if (page() !== "desk" || link.sale || !start) return;
    history.replaceState(CHOSEN, "", `${DESK}?sale=${start}`);
    dispatchEvent(new PopStateEvent("popstate", { state: CHOSEN }));
  }, [link.sale, start]);

  const refreshAll = useCallback(async () => {
    await Promise.all([refresh(), loadSales()]);
  }, [refresh, loadSales]);

  return (
    <section className="desk" id="sales">
      <div className="title">
        <div>
          <h1>{TITLE[view]}</h1>
          <p>
            {LEAD[view]}
          </p>
        </div>
        <div className="wallet">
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
            <>
              <a className="btn line" href="/#example">
                See an example first
              </a>
            </>
          )}
        </div>
      </div>
      {link.broken && !opening && (
        <Notice text="This sale link is not complete, so it names no sale. Below is another one. Ask for the link again to see the right sale." />
      )}
      <WalletNotice wallet={wallet} />
      {opening ? (
        <CreateSale account={account} connect={connect} onCreated={(created) => go(`${DESK}?sale=${created}`)} />
      ) : mine ? (
        <MySales connect={account ? undefined : connect} none={joined?.length === 0} failed={listFailed && !sales} retry={() => void loadSales()} />
      ) : (
        <>
          <div className="live">
            {error && (
              <div className="panel" role="alert">
                <p>{error}</p>
                <div className="pair">
                  <button className="btn" onClick={() => void refresh()}>
                    Try again
                  </button>
                  {start && link.sale !== start && (
                    <a className="btn line" href={`${DESK}?sale=${start}`}>
                      Show a sale that is open
                    </a>
                  )}
                </div>
              </div>
            )}
            {sale && (
              <SalePanel key={`${sale.address}-${account}`} sale={sale} account={account} connect={connect} refresh={refreshAll} />
            )}
            {!sale && !error && !listFailed && (link.sale || !sales) && (
              <div className="skeleton" role="status" aria-label="Reading the sale" />
            )}
            {listFailed && !sales && (
              <div className="panel" role="alert">
                <p>BSC testnet did not answer, so the list of sales is missing.</p>
                <div className="actions">
                  <button className="btn" onClick={() => void loadSales()}>
                    Try again
                  </button>
                </div>
              </div>
            )}
            {sales?.length === 0 && !link.sale && <p className="panel">No sales yet. Open the first one.</p>}
          </div>
          <aside>
            {sales && sales.length > 0 && <SaleList sales={sales} shown={sale?.address} />}
            <div className="panel own">
              <h2>Have a token idea?</h2>
              <p>Open your own sale. With two tickets and a 10-minute vote, you can go through every step alone.</p>
              <a className="btn line" href={OPEN}>
                Open a sale
              </a>
            </div>
          </aside>
        </>
      )}
    </section>
  );
}

interface MySalesProps {
  /** Only when no wallet is connected. */
  connect: (() => void) | undefined;
  none: boolean;
  failed: boolean;
  retry: () => void;
}

/** Shown until the first sale of the wallet opens. */
function MySales({ connect, none, failed, retry }: MySalesProps) {
  if (connect) {
    return (
      <div className="panel own">
        <p>Connect the wallet you bought the ticket with. If a vote is open, it is the first thing you see.</p>
        <button className="btn" onClick={connect}>
          Connect wallet
        </button>
      </div>
    );
  }
  if (failed) {
    return (
      <div className="panel own" role="alert">
        <p>BSC testnet did not answer, so your sales are missing.</p>
        <button className="btn" onClick={retry}>
          Try again
        </button>
      </div>
    );
  }
  if (!none) return <div className="skeleton" role="status" aria-label="Looking for your sales" />;
  return (
    <div className="panel own">
      <p>This wallet holds no ticket in the 20 latest sales. If yours is older, open the link you bought it from.</p>
      <a className="btn" href={DESK}>
        Buy a ticket
      </a>
    </div>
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
      <Notice text="This wallet has almost no tBNB, which pays the network fee. It is free. The faucet wants 0.002 BNB on mainnet in this wallet. BNB Chain's Telegram bot is the other way.">
        <a className="btn" href={FAUCET}>
          Get free tBNB
        </a>
        <a className="btn line" href={FAUCET_BOT}>
          Ask the Telegram bot
        </a>
      </Notice>
    );
  }
  return null;
}
