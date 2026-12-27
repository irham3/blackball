import type { Address } from "viem";
import { DESK } from "./route.ts";
import { short } from "./shared.tsx";
import type { SaleSummary } from "./useSales.ts";

/** Sales to choose from. The ones the wallet holds tickets in come first. */
export function SaleList({ sales, shown }: { sales: SaleSummary[]; shown: Address | undefined }) {
  const mine = sales.filter((sale) => sale.held > 0);
  const others = sales.filter((sale) => sale.held === 0);
  return (
    <nav aria-label="Sales" className="recent">
      {mine.length > 0 && <Group title="Sales you hold tickets in" sales={mine} shown={shown} />}
      {others.length > 0 && <Group title={mine.length ? "Other sales" : "All sales"} sales={others} shown={shown} />}
    </nav>
  );
}

function Group({ title, sales, shown }: { title: string; sales: SaleSummary[]; shown: Address | undefined }) {
  return (
    <>
      <h2>{title}</h2>
      <ul>
        {sales.map(({ address, name, held, state }) => (
          <li key={address}>
            <a href={`${DESK}?sale=${address}`} aria-current={address === shown ? "true" : undefined}>
              <b>{name}</b> <code>{short(address)}</code>
              <span>
                {state}
                {held > 0 && `. You hold ${held}`}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
