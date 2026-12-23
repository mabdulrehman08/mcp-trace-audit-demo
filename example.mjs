import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const client = new Client({ name: "trace-audit-example", version: "1.0.0" });
const endpoint = new URL("http://127.0.0.1/mcp");
endpoint.port = process.env.PORT ?? "3217";
try {
  await client.connect(new StreamableHTTPClientTransport(endpoint));
  const result = await client.callTool({
    name: "audit_trace",
    arguments: {
      events: [
        { callId: "check-inventory", phase: "start", ms: 10 },
        { callId: "lookup-hours", phase: "start", ms: 15 },
        { callId: "check-inventory", phase: "success", ms: 40 },
      ],
    },
  });
  if (result.isError) throw new Error(JSON.stringify(result.content));
  console.log(JSON.stringify(result.structuredContent, null, 2));
} finally {
  await client.close();
}
