import { ArrowRight, Check, Copy } from "@phosphor-icons/react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef, useState } from "react";
import { REPO, still } from "./shared.tsx";

const TAGS: [boolean, string, string][] = [
  [true, "Real Flap launch", "The last ticket launched a token through Flap’s own Portal"],
  [true, "Real proofs", "Semaphore proofs made in the browser and checked by the contract"],
  [true, "Full sale in the app", "Create, buy, launch, vote, settle and claim, tested on a local copy of BSC testnet"],
  [true, "Public testnet", "Our script ran one whole sale there, down to a blocked payout"],
  [false, "Audit", "None. Use test money only."],
];
const COMMAND = "git clone --recurse-submodules https://github.com/irham3/blackball";

export function Today() {
  const root = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  const { contextSafe } = useGSAP(() => {
    if (still) return;
    gsap.from(".tag", { rotation: (i) => (i % 2 ? 24 : -20), duration: 2.4, ease: "elastic.out(1.1,0.22)", stagger: 0.09, scrollTrigger: { trigger: ".hooks", start: "top 82%" } });
  }, { scope: root });
  const swing = contextSafe((e: React.PointerEvent<HTMLElement>) => {
    if (still) return;
    const b = e.currentTarget.getBoundingClientRect();
    gsap.fromTo(e.currentTarget, { rotation: e.clientX < b.left + b.width / 2 ? 7 : -7 }, { rotation: 0, duration: 1.8, ease: "elastic.out(1.2,0.25)", overwrite: true });
  });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(COMMAND);
    } catch {
      const t = document.createElement("textarea");
      t.value = COMMAND;
      document.body.append(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <section ref={root} id="today" className="today">
      <h2>What works today</h2>
      <ul className="hooks">
        {TAGS.map(([done, title, text]) => (
          <li key={title}><div className={done ? "tag" : "tag not"} onPointerEnter={swing}><b>{title}</b><span>{text}</span><em>{done ? "Works" : "Not yet"}</em></div></li>
        ))}
      </ul>
      <div className="limits">
        <h3>What the vote cannot do</h3>
        <ul>
          <li>You hide among the ticket holders. In a sale of ten, that is a crowd of ten.</li>
          <li>Voting from the wallet that bought your ticket gives you away. Use the relayer.</li>
          <li>A creator can buy tickets to make a block harder. That money goes into the pool like everyone else’s.</li>
        </ul>
      </div>
      <div className="end">
        <div>
          <h2>Take the box apart</h2>
          <p>The contracts, the relayer and this page are open source</p>
        </div>
        <button className="slip code" onClick={copy}><code>{COMMAND}</code>{copied ? <Check size={20} aria-label="Copied" /> : <Copy size={20} aria-label="Copy the command" />}</button>
        <div className="links">
          <a href="#desk">Open the sale desk<ArrowRight size={18} /></a>
          <a href={`${REPO}/blob/main/docs/testnet-run.md`}>See the testnet run<ArrowRight size={18} /></a>
          <a href={REPO}>Read the code<ArrowRight size={18} /></a>
          <a href={`${REPO}/blob/main/README.md`}>Read the limits<ArrowRight size={18} /></a>
        </div>
      </div>
      <footer className="credits">
        <p><span>Built on</span><a href="https://www.bnbchain.org"><img src="/brand/partners/bnb-chain-logo.svg" alt="BNB Chain" width="148" height="26" /></a></p>
        <p><span>Uses</span><a href="https://flap.sh"><img src="/brand/partners/flap-logo.svg" alt="Flap" width="128" height="22" /></a><span>Pool Launch</span></p>
        <small>These logos belong to their owners, who do not endorse this project.</small>
      </footer>
    </section>
  );
}
