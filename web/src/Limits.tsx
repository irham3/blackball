import { ArrowUpRight } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import contract from "../../contracts/src/BlackballLauncher.sol?raw";
import { REPO, rise, Say, Seg } from "./shared.tsx";

const CLONE = `git clone --recurse-submodules ${REPO}`;
const FUNCTIONS = [
  ["veto", "veto"],
  ["settle", "settle"],
] as const;
/** The line of each function that a reader should not miss. */
const KEY_LINE = { veto: "nullifierUsed[proof.nullifier]) revert", settle: "bool vetoed =" };
const LIMITS = [
  ["No audit", "Use test money only"],
  ["Small sale, small crowd", "You can only hide among the ticket holders"],
  ["Votes carry a time", "Anyone can see when each vote arrived, so wait a while before you send yours"],
  [
    "Your own wallet gives you away",
    "Send the vote through the relayer, which sees your internet address but not your ticket",
  ],
];

/** One function of the deployed contract, cut from the source file itself so the two cannot differ. */
function sourceOf(name: string) {
  const from = contract.indexOf(`    function ${name}(`);
  const to = contract.indexOf("\n    }\n", from) + 6;
  return contract
    .slice(from, to)
    .split("\n")
    .map((line) => line.replace(/^ {4}/, ""));
}

/** A long line wraps two steps deeper than it starts. */
function hang(line: string) {
  const depth = line.search(/\S|$/) + 4;
  return { paddingLeft: `${depth}ch`, textIndent: `-${depth}ch` };
}

export function Limits() {
  const [name, setName] = useState<keyof typeof KEY_LINE>("veto");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <section className="close ivory" id="limits">
      <div className="wrap">
        <motion.div className="code" {...rise}>
          <Seg
            name="function"
            label="Contract function"
            className="tabs"
            options={FUNCTIONS}
            value={name}
            set={setName}
          >
            <a href={`${REPO}/blob/main/contracts/src/BlackballLauncher.sol`}>
              BlackballLauncher.sol
              <ArrowUpRight size={14} weight="bold" />
            </a>
          </Seg>
          <pre tabIndex={0} aria-label={`Source of ${name}`}>
            <Say id={name}>
              {sourceOf(name).map((line, i) => (
                <span
                  key={i}
                  className={line.includes("//") ? "comment" : line.includes(KEY_LINE[name]) ? "key" : ""}
                  style={hang(line)}
                >
                  {line}
                </span>
              ))}
            </Say>
          </pre>
        </motion.div>
        <motion.div className="lim" {...rise}>
          <h2>What it cannot do yet</h2>
          <ul>
            {LIMITS.map(([title, text]) => (
              <li key={title}>
                <b>{title}</b>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </motion.div>
        <div className="clone">
          <button onClick={() => void navigator.clipboard.writeText(CLONE).then(() => setCopied(true))}>
            <code>{CLONE}</code>
            <span aria-live="polite">
              <Say>{copied ? "Copied" : "Copy"}</Say>
            </span>
          </button>
          <a className="btn ink" href="#desk">
            Open the live sale
          </a>
        </div>
      </div>
    </section>
  );
}
