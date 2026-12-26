// The veto relayer for Cloudflare Pages.
import { privateKeyToAccount } from "viem/accounts";
import { answer, RESPONSE_HEADERS, type RelayEnv } from "../../server/relay.ts";

interface Context {
  request: Request;
  env: RelayEnv;
  waitUntil(work: Promise<unknown>): void;
}

// The first account builds large curve tables. Built while the instance starts, they do not count against the
// 10 ms of CPU time the free plan gives each request. This key is a public dummy.
privateKeyToAccount(`0x${"1".padStart(64, "0")}`);

async function* chunksOf(body: ReadableStream<Uint8Array> | null) {
  const reader = body?.getReader();
  for (let part = await reader?.read(); part && !part.done; part = await reader?.read()) yield part.value;
}

export async function onRequest({ request, env, waitUntil }: Context): Promise<Response> {
  const work = answer(request.method, request.headers.get("cf-connecting-ip") ?? "", request.headers.get("content-type"), chunksOf(request.body), env);
  // A voter who closes the page must not leave a proof half sent and marked as in flight.
  waitUntil(work);
  const { status, data } = await work;
  return new Response(JSON.stringify(data), { status, headers: RESPONSE_HEADERS });
}
