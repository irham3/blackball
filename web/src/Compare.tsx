import { motion } from "motion/react";
import { useState } from "react";
import { AMOUNT, RUN } from "./run.ts";
import { rise, Say, Seg } from "./shared.tsx";

const SPLIT = [0, 1, 0, 0, 1, 0, 1, 0, 0, 0];

/** The route of the trade tax, with and without Blackball in it. */
export function Compare() {
  const [mode, setMode] = useState<"flap" | "both">("both");
  const flap = mode === "flap";
  return (
    <section className={flap ? "rule ivory flap" : "rule ivory"} id="rule">
      <div className="wrap">
        <div className="head">
          <h2>Flap launches the token, Blackball holds the tax</h2>
          <Seg
            name="mode"
            label="Compare"
            className="lite"
            options={[
              ["flap", "Flap alone"],
              ["both", "With Blackball"],
            ]}
            value={mode}
            set={setMode}
          />
        </div>
        <motion.ol className="route" {...rise}>
          <li>
            <h3>People trade</h3>
            <p>Each trade pays a 3% tax</p>
            <div className="ticks" aria-hidden="true">
              {["Buy", "Sell", "Buy", "Buy"].map((side, i) => (
                <div key={i} style={{ animationDelay: `${i * -1.5}s` }}>
                  <span>{side}</span>
                  <span>3%</span>
                </div>
              ))}
            </div>
          </li>
          <li className="bb" aria-hidden={flap}>
            <div>
              <h3>The sale keeps the tax</h3>
              <p>The creator cannot take it</p>
              <div className="hold">
                <span>Held in the sale</span>
                <b>{AMOUNT}</b>
              </div>
            </div>
          </li>
          <li className="bb" aria-hidden={flap}>
            <div>
              <h3>The creator asks</h3>
              <p>Buyers get time to object</p>
              <div className="hold">
                <span>Time to object</span>
                <b>{RUN.windowMinutes} min</b>
              </div>
            </div>
          </li>
          <li className="end">
            <h3>
              <Say>{flap ? "The creator is paid" : "Buyers decide"}</Say>
            </h3>
            <p>
              <Say>
                {flap
                  ? "Buyers can sell or complain in public"
                  : "Three objections out of ten, and they split the money"}
              </Say>
            </p>
            <div className="split" aria-hidden="true">
              {SPLIT.map((black, i) => (
                <u
                  key={i}
                  className={black ? "k" : ""}
                  style={{
                    left: `${(i % 5) * 17.5 + (i > 4 ? 8 : 0)}%`,
                    bottom: i < 5 ? 34 : 0,
                    transitionDelay: `${i * 18}ms`,
                  }}
                />
              ))}
              <em>
                <span>Paid to the creator</span>
                <b>{AMOUNT}</b>
              </em>
            </div>
          </li>
        </motion.ol>
        <p className="sum">
          <Say>
            {flap
              ? "The tax goes straight to the creator, so a buyer who objects has nothing to stop"
              : "Flap still runs the launch and the trading. Blackball is the contract that receives the tax and counts the votes"}
          </Say>
        </p>
      </div>
    </section>
  );
}
