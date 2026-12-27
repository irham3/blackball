import assert from "node:assert/strict";
import { test } from "node:test";
import { movedTo, saleLink } from "../src/route.ts";

const SALE = "0x0F89c7ecAD3232E565472bd72a965b42122D6F17";
const at = (url: string) => movedTo(new URL(url, "https://blackball.test"));

test("links from before the app had its own page still open it", () => {
  assert.equal(at("/#desk"), "/app");
  assert.equal(at(`/?sale=${SALE}`), `/app?sale=${SALE}`);
  assert.equal(at(`/?sale=${SALE}#desk`), `/app?sale=${SALE}`);
  assert.equal(at(`/app?sale=${SALE}`), undefined);
  assert.equal(at(`/?sale=${SALE}#docs`), undefined);
});

test("a cut-off sale link is reported, not taken for the latest sale", () => {
  assert.deepEqual(saleLink(`?sale=${SALE}`), { sale: SALE, broken: false });
  assert.deepEqual(saleLink(`?sale=${SALE.toLowerCase()}`), { sale: SALE, broken: false });
  assert.deepEqual(saleLink("?sale=0x0F89c7"), { broken: true });
  assert.deepEqual(saleLink(""), { broken: false });
});
