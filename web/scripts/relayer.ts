// Runs the veto relayer locally: `npm run relayer` (Vite proxies /api to it).
import { createServer } from "node:http";
import handler from "../api/veto.ts";

createServer((req, res) => void handler(req, res)).listen(8787, "127.0.0.1", () =>
  console.log("Veto relayer on http://127.0.0.1:8787"),
);
