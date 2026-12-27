import { AnimatePresence, motion } from "motion/react";
import { lazy, Suspense, useEffect, useEffectEvent, useState, type MouseEvent as ReactMouseEvent } from "react";
import { Hero } from "./Hero.tsx";
import { Payout } from "./Payout.tsx";
import { Planner } from "./Planner.tsx";
import { DESK, go, MINE, OPEN, page, type View } from "./route.ts";
import { usePageScroll } from "./scroll.ts";
import { BnbLogo, FlapLogo, Mark, REPO } from "./shared.tsx";
import { Start } from "./Start.tsx";

// The identity and chain libraries are heavy, so only the pages that need them load them.
const Desk = lazy(() => import("./Desk.tsx"));
const Docs = lazy(() => import("./Docs.tsx"));
const ExampleSale = lazy(() => import("./ExampleSale.tsx"));

const HOME_LINKS = [
  [DESK, "Live sales"],
  [OPEN, "Open a sale"],
  ["/#example", "Example"],
  ["/#docs", "Docs"],
];
const APP_LINKS = [
  [DESK, "Live sales"],
  [MINE, "My sales"],
  [OPEN, "Open a sale"],
  ["/#example", "Example"],
];

const TITLES: Record<View, string> = {
  home: "Blackball: block a token creator's payout in a secret vote",
  desk: "Live sales | Blackball",
  mine: "My sales | Blackball",
  open: "Open a sale | Blackball",
  example: "Example sale | Blackball",
  docs: "Docs | Blackball",
};
const CURRENT: Partial<Record<View, string>> = { desk: DESK, mine: MINE, open: OPEN, example: "/#example" };

/** Follows links between our own pages without loading them again, so a connected wallet stays connected. */
function useOwnLinks(onChange: () => void) {
  const changed = useEffectEvent(onChange);
  useEffect(() => {
    const follow = (event: MouseEvent) => {
      const link = (event.target as Element).closest("a");
      if (!link || link.origin !== location.origin || event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (link.pathname === location.pathname && link.search === location.search && link.hash) return;
      event.preventDefault();
      if (link.pathname === location.pathname) scrollTo(0, 0);
      if (link.href !== location.href) go(link.href);
    };
    const move = () => changed();
    document.addEventListener("click", follow);
    addEventListener("hashchange", move);
    addEventListener("popstate", move);
    return () => {
      document.removeEventListener("click", follow);
      removeEventListener("hashchange", move);
      removeEventListener("popstate", move);
    };
  }, []);
}

function skipToContent(event: ReactMouseEvent<HTMLAnchorElement>) {
  // Without this the hash would change, and the hash decides which page is shown.
  event.preventDefault();
  document.getElementById("main")?.focus();
}

export function App() {
  const [view, setView] = useState(page);
  const settle = usePageScroll(view);
  const home = view === "home";

  useOwnLinks(() => setView(page()));
  useEffect(() => {
    document.title = TITLES[view];
  }, [view]);

  return (
    <>
      <a className="skip" href="#main" onClick={skipToContent}>
        Skip to content
      </a>
      <header className="top">
        <a className="brand" href="/">
          <Mark />
          <span>Blackball</span>
        </a>
        <nav aria-label="Main" className={home ? undefined : "app-nav"}>
          {(home ? HOME_LINKS : APP_LINKS).map(([href, text]) => (
            <a key={href} href={href} aria-current={href === CURRENT[view] ? "page" : undefined}>
              {text}
            </a>
          ))}
        </nav>
        {home ? (
          <a className="btn line start" href={DESK}>
            Buy a ticket
          </a>
        ) : (
          <a className="btn line" href={view === "docs" ? DESK : "/#docs"}>
            {view === "docs" ? "Live sales" : "Docs"}
          </a>
        )}
      </header>
      <AnimatePresence mode="wait" onExitComplete={() => requestAnimationFrame(settle)}>
        <motion.main
          id="main"
          tabIndex={-1}
          key={view}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.16 } }}
          transition={{ duration: 0.3 }}
        >
          <Page view={view} />
        </motion.main>
      </AnimatePresence>
      <footer>
        <div className="wrap">
          <a className="brand" href="/">
            <Mark />
            <span>Blackball</span>
          </a>
          <p>
            Built on <BnbLogo /> with <FlapLogo /> Pool Launch
          </p>
          <a href="/#docs">Docs</a>
          <a href={REPO}>Source code</a>
          <a href={`${REPO}/blob/main/docs/testnet-run.md`}>Testnet run</a>
          <a href={`${REPO}/blob/main/SECURITY.md`}>Security</a>
          <small>Logos belong to their owners, who do not endorse this project.</small>
        </div>
      </footer>
    </>
  );
}

function Page({ view }: { view: View }) {
  if (view !== "home") {
    if (view === "desk" || view === "mine" || view === "open") {
      return (
        <Suspense fallback={<div className="desk" />}>
          <Desk view={view} />
        </Suspense>
      );
    }
    const Screen = { example: ExampleSale, docs: Docs }[view];
    return (
      <Suspense fallback={<div className="desk" />}>
        <Screen />
      </Suspense>
    );
  }
  return (
    <>
      <Hero />
      <Payout />
      <Planner />
      <Start />
    </>
  );
}
