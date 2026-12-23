export const REPO = "https://github.com/irham3/blackball";
export const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

export const Pea = ({ black = false }: { black?: boolean }) => (
  <span aria-hidden="true" className={`pea ${black ? "black" : "ivory"}`} />
);
