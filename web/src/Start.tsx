import { motion } from "motion/react";
import { DESK } from "./route.ts";
import { FAUCET, FAUCET_BOT, rise, WALLET_INSTALL } from "./shared.tsx";

/** What a visitor needs, what happens to the money, and the way in. */
export function Start() {
  return (
    <section className="close ivory" id="start">
      <motion.div className="wrap" {...rise}>
        <h2>Two free things to get first</h2>
        <ol>
          <li>
            <b>A browser wallet</b>
            <span>
              Any works, such as <a href={WALLET_INSTALL}>MetaMask</a>
            </span>
          </li>
          <li>
            <b>A little tBNB for network fees</b>
            <span>
              Free from the <a href={FAUCET}>faucet</a>, if the wallet already holds 0.002 BNB on mainnet. If not, ask{" "}
              <a href={FAUCET_BOT}>BNB Chain&rsquo;s Telegram bot</a>
            </span>
          </li>
        </ol>
        <p>
          A ticket buys part of the new token, a secret vote, and a share of every payout that gets blocked. The app gives
          you the test money for it. That money goes into the token&rsquo;s trading pool and stays there, unless the sale
          does not fill in time. Then you get it all back.
        </p>
        <div className="pair">
          <a className="btn ink" href={DESK}>
            Buy a ticket
          </a>
          <a className="btn inkline" href="/#docs">
            Read the docs
          </a>
        </div>
      </motion.div>
    </section>
  );
}
