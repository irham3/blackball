import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { still } from "./shared.tsx";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * One smooth scroll for the page, advanced on GSAP's ticker so ScrollTrigger reads the same frame.
 * `past` turns true once the opening scene has left the top; `settle` restores the place after a page change.
 */
export function usePageScroll(view: "home" | "desk") {
  const lenis = useRef<Lenis>(undefined);
  const homePlace = useRef(0);
  const [past, setPast] = useState(false);

  useEffect(() => {
    history.scrollRestoration = "manual";
    if (still) return;
    const smooth = new Lenis({ autoRaf: false });
    lenis.current = smooth;
    smooth.on("scroll", ScrollTrigger.update);
    const tick = (seconds: number) => smooth.raf(seconds * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    // Lenis's own anchor option warns about links that lead to the other page, so glide only to sections that exist.
    const glide = (event: MouseEvent) => {
      const href = (event.target as Element).closest("a")?.getAttribute("href");
      const section = href?.startsWith("#") && href.length > 1 ? document.getElementById(href.slice(1)) : null;
      if (!section || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      section.tabIndex = -1;
      history.pushState(null, "", href);
      smooth.scrollTo(section, { onComplete: () => section.focus({ preventScroll: true }) });
    };
    document.addEventListener("click", glide);
    return () => {
      document.removeEventListener("click", glide);
      gsap.ticker.remove(tick);
      smooth.destroy();
    };
  }, []);

  useEffect(() => {
    const save = () => {
      if (view === "home") homePlace.current = scrollY;
      const scene = document.querySelector(".run");
      setPast((scene?.getBoundingClientRect().bottom ?? 0) < 73);
    };
    addEventListener("scroll", save, { passive: true });
    return () => removeEventListener("scroll", save);
  }, [view]);

  // Triggers are measured in pixels, so measure again whenever content changes height.
  useEffect(() => {
    let timer = 0;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(() => ScrollTrigger.refresh(), 150);
    });
    observer.observe(document.body);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  // A shared link to a section lands there once the sections have their height.
  const opened = useEffectEvent(() => {
    if (location.hash.length > 1) settle();
  });
  useEffect(() => {
    const timer = setTimeout(opened, 400);
    return () => clearTimeout(timer);
  }, []);

  function settle() {
    lenis.current?.resize();
    const section = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
    const place = view === "desk" ? 0 : (section ? section.getBoundingClientRect().top + scrollY : homePlace.current);
    if (lenis.current) lenis.current.scrollTo(place, { immediate: true, force: true });
    else scrollTo(0, place);
    ScrollTrigger.refresh();
  }

  return { past, settle };
}
