import { useEffect, useRef } from "react";
import { startCrowd } from "./crowdShader.ts";

/** The hero backdrop: a tray of tickets as wide as the page, where no black ball stays in one place. */
export function Crowd() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => startCrowd(canvas.current!), []);
  return <canvas ref={canvas} className="crowd" aria-hidden="true" />;
}
