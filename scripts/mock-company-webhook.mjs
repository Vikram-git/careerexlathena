#!/usr/bin/env node
import { createServer } from "node:http";
import { createHmac } from "node:crypto";

const PORT = Number(process.env.MOCK_WEBHOOK_PORT || 9090);
const SECRET =
  process.env.COMPANY_WEBHOOK_SECRET || "local-dev-webhook-secret";
const FAIL_UNTIL = Number(process.env.MOCK_FAIL_UNTIL || 0);
let hits = 0;
const seen = new Set();

const server = createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/webhook") {
    res.writeHead(404);
    res.end("not found");
    return;
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks);
  const sig = req.headers["x-exlathena-signature"] || "";
  const expected =
    "sha256=" + createHmac("sha256", SECRET).update(raw).digest("hex");
  hits += 1;
  if (hits <= FAIL_UNTIL) {
    res.writeHead(500);
    res.end("forced fail");
    console.log(`[mock] forced fail #${hits}`);
    return;
  }
  if (sig !== expected) {
    res.writeHead(401);
    res.end("bad signature");
    console.log("[mock] bad signature");
    return;
  }
  const id = req.headers["x-idempotency-key"] || "?";
  const duplicate = seen.has(id);
  seen.add(String(id));
  const body = JSON.parse(raw.toString("utf8"));
  console.log(
    `[mock] ok type=${body.type} id=${id}${duplicate ? " (dup)" : ""}`,
  );
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ ok: true, duplicate }));
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`mock company webhook on http://127.0.0.1:${PORT}/webhook`);
});
