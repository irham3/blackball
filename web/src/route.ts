import { isAddress } from "viem/utils";

export const saleFromUrl = () => {
  const value = new URLSearchParams(location.search).get("sale");
  return value && isAddress(value) ? value : undefined;
};

/** A shared sale link opens the desk. Any other hash is a section of the first page. */
export const page = (): "desk" | "home" => (location.hash === "#desk" || (!location.hash && saleFromUrl()) ? "desk" : "home");
