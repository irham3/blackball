import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { motion } from "motion/react";
import { useRef } from "react";

const actions = [
  ["Opens a sale", "Ten tickets, 0.25 tBNB each"],
  ["The tenth ticket sells", "The token launches on Flap"],
  ["Trade tax collects", "0.6 tBNB waits in the contract"],
  ["Asks for the money", "This is where backers answer"],
  ["Waits for the count", "Three black balls of ten stop it"],
] as const;

/** An example of one sale, told as what its creator does. */
export function Timeline() {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ".line span",
          { scaleY: 0.15 },
          { scaleY: 1, ease: "none", scrollTrigger: { trigger: root.current, start: "top 20%", end: "bottom 60%", scrub: true } },
        );
      });
    },
    { scope: root },
  );

  return (
    <div className="timeline" ref={root}>
      <p className="timeline-title">What a creator does, in an example sale</p>
      <div className="line" aria-hidden="true">
        <span />
      </div>
      <ol>
        {actions.map(([title, detail], index) => (
          <motion.li
            key={title}
            data-decision={index === 3 || undefined}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 + index * 0.12 }}
          >
            <strong>{title}</strong>
            <span>{detail}</span>
            {index === 3 && <a href="#try">Answer it in the practice round</a>}
          </motion.li>
        ))}
      </ol>
    </div>
  );
}
