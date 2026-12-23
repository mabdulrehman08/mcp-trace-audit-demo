import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout } from "node:timers/promises";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

test("MCP discovery, trace results, and input validation", { timeout: 15000 }, async (t) => {
  const probe = createServer().listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => probe.once("listening", resolve).once("error", reject));
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  const url = new URL(`http://127.0.0.1:${port}/mcp`);
  const child = spawn(process.execPath, ["server.mjs"], { env: { ...process.env, PORT: String(port) }, stdio: "inherit" });
  t.after(() => child.kill());
  for (let attempt = 0; attempt < 80; attempt++) {
    try { await fetch(url, { signal: AbortSignal.timeout(300) }); break; }
    catch { await setTimeout(100); }
  }
  const client = new Client({ name: "trace-audit-test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(url));
  t.after(() => client.close());
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(({ name }) => name), ["audit_trace"]);
  const events = [
    ["a", "start", 0], ["b", "start", 1], ["c", "success", 2],
    ["d", "start", 3], ["d", "start", 4], ["e", "start", 9],
    ["a", "success", 10], ["b", "error", 12], ["e", "success", 8],
    ["f", "start", 13], ["g", "start", 14], ["g", "error", 15], ["g", "success", 16],
  ].map(([callId, phase, ms]) => ({ callId, phase, ms }));
  const run = (args) => client.callTool({ name: "audit_trace", arguments: args });
  const result = await run({ events });
  assert.deepEqual(result.structuredContent?.calls, [
    { callId: "a", status: "success", durationMs: 10, issues: [] },
    { callId: "b", status: "error", durationMs: 11, issues: [] },
    { callId: "c", status: "invalid", durationMs: null, issues: ["missing start"] },
    { callId: "d", status: "invalid", durationMs: null, issues: ["duplicate start"] },
    { callId: "e", status: "invalid", durationMs: null, issues: ["terminal event precedes start"] },
    { callId: "f", status: "incomplete", durationMs: null, issues: ["missing terminal event"] },
    { callId: "g", status: "invalid", durationMs: null, issues: ["duplicate terminal event"] },
  ]);
  const empty = await run({ events: [] });
  assert.deepEqual(empty.structuredContent, { calls: [] });
  const invalid = await run({ events: [{ callId: "a", phase: "unknown", ms: 0 }] });
  assert.equal(invalid.isError, true);
});
