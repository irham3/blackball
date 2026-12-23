import "@fontsource/libre-caslon-text/latin-400.css";
import "@fontsource/libre-caslon-display/latin-400.css";
import "@fontsource-variable/public-sans/wght.css";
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
