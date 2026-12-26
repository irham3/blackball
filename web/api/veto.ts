// The veto relayer for Node: Vercel, and `npm run relayer` on your own machine.
import type { IncomingMessage, ServerResponse } from "node:http";
import { answer, RESPONSE_HEADERS } from "../server/relay.ts";

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const visitor = req.socket.remoteAddress ?? "";
  const { status, data } = await answer(req.method, visitor, req.headers["content-type"], req, process.env);
  res.writeHead(status, RESPONSE_HEADERS);
  res.end(JSON.stringify(data));
}
