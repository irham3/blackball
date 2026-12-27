import type { Address } from "viem";
import { getAddress, isAddress } from "viem/utils";

export type View = "home" | "desk" | "mine" | "open" | "example" | "docs";

export const DESK = "/app";
export const MINE = `${DESK}#mine`;
export const OPEN = `${DESK}#open`;
const isDesk = (pathname: string) => /^\/app(\.html)?\/?$/.test(pathname);

/** The sale a link names. `broken` is a link that names something that is not an address. */
export function saleLink(search = location.search): { sale?: Address; broken: boolean } {
  const value = new URLSearchParams(search).get("sale");
  if (!value) return { broken: false };
  return isAddress(value) ? { sale: getAddress(value), broken: false } : { broken: true };
}

/** Links from before the app had its own page: `/#desk`, `/?sale=0x…` and `/?sale=0x…#desk`. */
export function movedTo({ pathname, search, hash }: Pick<Location, "pathname" | "search" | "hash">): string | undefined {
  const old = hash === "#desk" || (!hash && new URLSearchParams(search).has("sale"));
  return old && !isDesk(pathname) ? DESK + search : undefined;
}

/** What the address bar asks for. Any other hash on the first page is one of its sections. */
export function page(): View {
  const moved = movedTo(location);
  if (moved) history.replaceState(null, "", moved);
  if (isDesk(location.pathname)) return ({ "#open": "open", "#mine": "mine" } as const)[location.hash] ?? "desk";
  if (location.hash === "#example") return "example";
  return location.hash.startsWith("#docs") ? "docs" : "home";
}

/** Changes the address without loading the page, and tells everyone who shows something for it. */
export function go(url: string) {
  history.pushState(null, "", url);
  dispatchEvent(new PopStateEvent("popstate"));
}
