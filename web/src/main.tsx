import "@fontsource-variable/red-hat-mono/wght.css";
import "@fontsource-variable/schibsted-grotesk/wght.css";
import "lenis/dist/lenis.css";
import { MotionConfig } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
);
