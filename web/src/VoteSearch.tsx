import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { motion } from "motion/react";
import { useState } from "react";
import { RUN } from "./run.ts";
import { EXPLORER, rise, Say, Seg, short } from "./shared.tsx";

const SELECTOR = "0x1868a951";
const PROOF = { name: "Proof", why: "Shows that the voter holds a ticket, without saying which." };
const WORDS = [
  { name: "Payout number", why: "This vote is about payout 1." },
  {
    name: "Depth of the proof",
    why: "How long a path the proof took through the list of tickets. It is 4 for all three votes, and the contract refuses any other number, so it says nothing about the ticket.",
  },
  {
    name: "Fingerprint of the ten tickets",
    why: "The same for every vote in this sale. It says which list the voter is on.",
  },
  {
    name: "One-time number",
    why: "Made from the voter's secret and this payout. The contract keeps it, so the same ticket cannot vote again.",
  },
  { name: "The answer", why: "1 means block." },
  { name: "What the vote is for", why: "Ties the vote to one payout of one sale, so it cannot be used elsewhere." },
  ...Array<typeof PROOF>(8).fill(PROOF),
];
const VOTES = [
  ["0", "Vote 1"],
  ["1", "Vote 2"],
  ["2", "Vote 3"],
] as const;

function result(who: string, message: string) {
  if (who === RUN.relayer) return { title: "Found as the sender", text: "The relayer sent the vote and paid the gas." };
  if (who === RUN.sale) return { title: "Found as the receiver", text: "The vote went to the sale contract." };
  const bytes = message.slice(2).length / 2;
  return message.includes(who.slice(2).toLowerCase())
    ? { title: "Found in the message", text: "" }
    : { title: "Not in this vote", text: `We searched all ${bytes} bytes, the sender and the receiver.` };
}

/** Three real votes, word by word, and a search for every wallet in the sale. */
export function VoteSearch() {
  const [index, setIndex] = useState<(typeof VOTES)[number][0]>("0");
  const [who, setWho] = useState(RUN.buyers[0]!);
  const [word, setWord] = useState(3);
  const [searches, setSearches] = useState(0);
  const vote = RUN.votes[Number(index)]!;
  const found = result(who, SELECTOR + vote.w.join(""));
  const wallet = (address: string) => (who === address ? <mark>{short(address)}</mark> : short(address));

  return (
    <section className="chain ivory" id="onchain">
      <div className="wrap">
        <div className="head">
          <h2>Search a real vote for the voter</h2>
          <p>This is the whole message the sale contract received. Pick a wallet and look for it.</p>
        </div>
        <motion.div className="term" {...rise}>
          <Seg
            name="vote"
            label="Vote"
            className="tabs"
            options={VOTES}
            value={index}
            set={(next) => {
              setIndex(next);
              setSearches(searches + 1);
            }}
          />
          <dl>
            <div>
              <dt>Sent by</dt>
              <dd>{wallet(RUN.relayer)}</dd>
            </div>
            <div>
              <dt>Sent to</dt>
              <dd>{wallet(RUN.sale)}</dd>
            </div>
            <div>
              <dt>Time, UTC</dt>
              <dd>{vote.t}</dd>
            </div>
            <div>
              <dt>Transaction</dt>
              <dd>
                <a href={`${EXPLORER}/tx/${vote.h}`}>{short(vote.h)}</a>
              </dd>
            </div>
          </dl>
          <div className="hexwrap">
            <div className="hex" key={searches}>
              {vote.w.map((value, i) => (
                <button
                  key={i}
                  aria-pressed={i === word}
                  className={searches ? "scan" : ""}
                  style={{ animationDelay: `${i * 34}ms` }}
                  onClick={() => setWord(i)}
                >
                  {value}
                </button>
              ))}
            </div>
            <p className="word" aria-live="polite">
              <Say id={String(Math.min(word, 6))}>
                <b>{WORDS[word]!.name}</b>
                {WORDS[word]!.why}
              </Say>
            </p>
          </div>
          <div className="find">
            <label htmlFor="who">Look for</label>
            <div className="sel">
              <select
                id="who"
                value={who}
                onChange={(event) => {
                  setWho(event.target.value);
                  setSearches(searches + 1);
                }}
              >
                {RUN.buyers.map((buyer, i) => (
                  <option key={buyer} value={buyer}>
                    Ticket {i + 1}, {short(buyer)}
                  </option>
                ))}
                <option value={RUN.relayer}>The relayer, {short(RUN.relayer)}</option>
                <option value={RUN.sale}>The sale, {short(RUN.sale)}</option>
              </select>
              <CaretDown size={16} weight="bold" />
            </div>
            <p aria-live="polite">
              <Say id={found.title}>
                <b>{found.title}</b> {found.text}
              </Say>
            </p>
          </div>
        </motion.div>
        <p className="own-proof">
          Want to make one yourself? The <a href="/#example">example sale</a> builds a real proof in your browser,
          without a wallet.
        </p>
      </div>
    </section>
  );
}
