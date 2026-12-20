import "@fontsource/libre-caslon-text/400.css";
import "@fontsource/public-sans/400.css";
import "@fontsource/public-sans/600.css";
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
