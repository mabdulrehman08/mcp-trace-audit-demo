import { MCPServer } from "mcp-use";
import { z } from "zod";

const event = z.object({
  callId: z.string().min(1).max(80),
  phase: z.enum(["start", "success", "error"]),
  ms: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
});

const server = new MCPServer({ name: "trace-audit", version: "1.0.0" });
server.tool({
  name: "audit_trace",
  description: "Review a synthetic tool trace for missing, duplicate, or inconsistent lifecycle events.",
  inputSchema: z.object({ events: z.array(event).max(500) }),
  outputSchema: z.object({
    calls: z.array(z.object({
      callId: z.string(),
      status: z.enum(["success", "error", "incomplete", "invalid"]),
      durationMs: z.number().nullable(),
      issues: z.array(z.string()),
    })),
  }),
}, async ({ events }) => {
  const calls = Array.from(Map.groupBy(events, ({ callId }) => callId), ([callId, entries]) => {
    const starts = entries.filter(({ phase }) => phase === "start");
    const ends = entries.filter(({ phase }) => phase !== "start");
    const issues = [];
    if (starts.length !== 1) issues.push(starts.length ? "duplicate start" : "missing start");
    if (ends.length > 1) issues.push("duplicate terminal event");
    const start = starts[0];
    const end = ends[0];
    if (start && end && (end.ms < start.ms || entries.indexOf(end) < entries.indexOf(start))) {
      issues.push("terminal event precedes start");
    }
    const status = issues.length ? "invalid" : (end?.phase ?? "incomplete");
    if (status === "incomplete") issues.push("missing terminal event");
    const durationMs = status === "success" || status === "error" ? end.ms - start.ms : null;
    return { callId, status, durationMs, issues };
  });
  return {
    content: [{ type: "text", text: JSON.stringify({ calls }) }],
    structuredContent: { calls },
  };
});

await server.listen(Number(process.env.PORT ?? 3217), { host: "127.0.0.1" });
