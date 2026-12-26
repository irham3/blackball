import { AnimatePresence, motion } from "motion/react";
import { lazy, Suspense, useEffect, useState } from "react";
import { Compare } from "./Compare.tsx";
import { Hero } from "./Hero.tsx";
import { Limits } from "./Limits.tsx";
import { Payout } from "./Payout.tsx";
import { Planner } from "./Planner.tsx";
import { page, type View } from "./route.ts";
import { usePageScroll } from "./scroll.ts";
import { BuiltOnBnb, Mark, REPO, UsesFlap } from "./shared.tsx";
import { VoteSearch } from "./VoteSearch.tsx";

// The identity and chain libraries are heavy, so only the pages that need them load them.
const Desk = lazy(() => import("./Desk.tsx"));
const ExampleSale = lazy(() => import("./ExampleSale.tsx"));

const HOME_LINKS = [
  ["#rule", "What it changes"],
  ["#run", "A real payout"],
  ["#onchain", "A vote on chain"],
  ["#sale", "Plan a sale"],
  ["#limits", "Limits"],
];
const APP_LINKS = [
  ["#desk", "Live sales"],
  ["#example", "Example sale"],
  ["#rule", "How it works"],
];

export function App() {
  const [view, setView] = useState(page);
  const settle = usePageScroll(view);
  const home = view === "home";

  useEffect(() => {
    const change = () => setView(page());
    addEventListener("hashchange", change);
    addEventListener("popstate", change);
    return () => {
      removeEventListener("hashchange", change);
      removeEventListener("popstate", change);
    };
  }, []);

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <a className="brand" href="#">
          <Mark />
          <span>Blackball</span>
        </a>
        <nav aria-label="Main">
          {(home ? HOME_LINKS : APP_LINKS).map(([href, text]) => (
            <a key={href} href={href} aria-current={href === `#${view}` ? "page" : undefined}>
              {text}
            </a>
          ))}
        </nav>
        {home ? (
          <a className="btn" href="#desk">
            Open the app
          </a>
        ) : (
          <a className="btn line" href={REPO}>
            Source code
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
          <a className="brand" href="#">
            <Mark />
            <span>Blackball</span>
          </a>
          <BuiltOnBnb />
          <UsesFlap />
          <a href={REPO}>Source code</a>
          <a href={`${REPO}/blob/main/docs/testnet-run.md`}>Testnet run</a>
          <small>Logos belong to their owners, who do not endorse this project</small>
        </div>
      </footer>
    </>
  );
}

function Page({ view }: { view: View }) {
  if (view !== "home")
    return <Suspense fallback={<div className="desk" />}>{view === "desk" ? <Desk /> : <ExampleSale />}</Suspense>;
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
