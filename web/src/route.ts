import { isAddress } from "viem/utils";

export const saleFromUrl = () => {
  const value = new URLSearchParams(location.search).get("sale");
  return value && isAddress(value) ? value : undefined;
};

export type View = "home" | "desk" | "example" | "docs";

/** A shared sale link opens the desk. Any other hash is a section of the first page. */
export function page(): View {
  if (location.hash === "#example") return "example";
  if (location.hash.startsWith("#docs")) return "docs";
  return location.hash === "#desk" || (!location.hash && saleFromUrl()) ? "desk" : "home";
}
