import { GithubLogo } from "@phosphor-icons/react/dist/csr/GithubLogo";
import { AnimatePresence, motion } from "motion/react";
import { lazy, Suspense, useEffect, useState } from "react";
import { Readers } from "./Readers.tsx";
import { page } from "./route.ts";
import { Scene } from "./Scene.tsx";
import { usePageScroll } from "./scroll.ts";
import { REPO } from "./shared.tsx";
import { Today } from "./Today.tsx";

// The identity and chain libraries are heavy, so they arrive after the headline.
const Practice = lazy(() => import("./Practice.tsx").then((module) => ({ default: module.Practice })));
const Desk = lazy(() => import("./Desk.tsx"));

export function App() {
  const [view, setView] = useState(page);
  const { past, settle } = usePageScroll(view);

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
      <header className={view === "desk" || past ? "top solid" : "top"}>
        <a className="brand" href="#">
          <img src="/brand/mark.svg" alt="" width="34" height="34" />
          Blackball
        </a>
        <nav aria-label="Main">
          <a href="#try" className="wide">
            Build a real proof
          </a>
          <a href="#readers" className="wide">
            Who sees what
          </a>
          <a href="#today" className="wide">
            What works today
          </a>
          <a href="#desk" aria-current={view === "desk" ? "page" : undefined}>
            Token sales
          </a>
          <a href={REPO} aria-label="Source code on GitHub">
            <GithubLogo size={24} />
          </a>
        </nav>
      </header>
      <AnimatePresence mode="wait" onExitComplete={() => requestAnimationFrame(settle)}>
        <motion.main
          id="main"
          tabIndex={-1}
          key={view}
          initial={{ y: 18 }}
          animate={{ y: 0, transitionEnd: { transform: "none" } }}
          exit={{ opacity: 0, transition: { duration: 0.16 } }}
          transition={{ duration: 0.35, ease: [0.2, 0, 0, 1] }}
        >
          {view === "desk" ? (
            <Suspense fallback={<div className="desk" />}>
              <Desk />
            </Suspense>
          ) : (
            <>
              <Scene />
              <Suspense fallback={<div id="try" className="practice wait" />}>
                <Practice />
              </Suspense>
              <Readers />
              <Today />
            </>
          )}
        </motion.main>
      </AnimatePresence>
    </>
  );
}
