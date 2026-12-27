import { AnimatePresence, motion } from "motion/react";
import { lazy, Suspense, useEffect, useEffectEvent, useState, type MouseEvent as ReactMouseEvent } from "react";
import { Compare } from "./Compare.tsx";
import { Hero } from "./Hero.tsx";
import { Limits } from "./Limits.tsx";
import { Payout } from "./Payout.tsx";
import { Planner } from "./Planner.tsx";
import { DESK, page, type View } from "./route.ts";
import { usePageScroll } from "./scroll.ts";
import { BnbLogo, FlapLogo, Mark, REPO } from "./shared.tsx";
import { VoteSearch } from "./VoteSearch.tsx";

// The identity and chain libraries are heavy, so only the pages that need them load them.
const Desk = lazy(() => import("./Desk.tsx"));
const Docs = lazy(() => import("./Docs.tsx"));
const ExampleSale = lazy(() => import("./ExampleSale.tsx"));

const HOME_LINKS = [
  ["#run", "A real payout"],
  ["#onchain", "A vote on chain"],
  ["#sale", "Plan a sale"],
  ["/#docs", "Docs"],
];
const APP_LINKS = [
  [DESK, "Live sales"],
  ["/#example", "Example sale"],
  [REPO, "Source code"],
];

const TITLES: Record<View, string> = {
  home: "Blackball: block a token creator's payout in a secret vote",
  desk: "Live sales | Blackball",
  example: "Example sale | Blackball",
  docs: "Docs | Blackball",
};
const CURRENT: Partial<Record<View, string>> = { desk: DESK, example: "/#example" };

/** Follows links between our own pages without loading them again, so a connected wallet stays connected. */
function useOwnLinks(onChange: () => void) {
  const changed = useEffectEvent(onChange);
  useEffect(() => {
    const follow = (event: MouseEvent) => {
      const link = (event.target as Element).closest("a");
      if (!link || link.origin !== location.origin || event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (link.pathname === location.pathname && link.hash) return;
      event.preventDefault();
      if (link.href === location.href) return scrollTo(0, 0);
      history.pushState(null, "", link.href);
      changed();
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
        <nav aria-label="Main">
          {(home ? HOME_LINKS : APP_LINKS).map(([href, text]) => (
            <a key={href} href={href} aria-current={href === CURRENT[view] ? "page" : undefined}>
              {text}
            </a>
          ))}
        </nav>
        {home ? (
          <a className="btn" href={DESK}>
            Open the app
          </a>
        ) : (
          <a className="btn line" href={view === "docs" ? DESK : "/#docs"}>
            {view === "docs" ? "Open the app" : "Docs"}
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
          <small>Logos belong to their owners, who do not endorse this project.</small>
        </div>
      </footer>
    </>
  );
}

function Page({ view }: { view: View }) {
  if (view !== "home") {
    const Screen = { desk: Desk, example: ExampleSale, docs: Docs }[view];
    return (
      <Suspense fallback={<div className="desk" />}>
        <Screen />
      </Suspense>
    );
  }
  return (
    <>
      <Hero />
      <Compare />
      <Payout />
      <VoteSearch />
      <Planner />
      <Limits />
    </>
  );
}
