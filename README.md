# MCP tool trace audit

A local, read-only MCP server built with [Manufact's mcp-use SDK](https://docs.mcp-use.com/typescript/getting-started/welcome). It helps someone reviewing a synthetic agent run distinguish a tool-reported error from a trace that ended before the tool reported any outcome.

## Run it

Use Node.js 24 or newer.

    npm ci
    npm test
    npm start

In a second terminal, run:

    node example.mjs

The example makes a real MCP call over loopback HTTP. The inventory lookup reports success in 30 ms and the hours lookup reports an incomplete trace with a missing terminal event. An MCP client can also connect over Streamable HTTP at http://127.0.0.1:3217/mcp and discover the audit_trace tool.

## Event contract

Each event supplies a call ID, a phase (start, success, or error), and an integer millisecond timestamp on a common clock. Assign a fresh call ID to each retry. Supply events in arrival order and keep the batch to 500 events. Concurrent calls may interleave. The tool groups by call ID and flags duplicate starts, duplicate terminal events, orphan terminal events, and terminal events that precede the start.

The response has a status and issues list per call. A duration appears only for valid completed calls. An incomplete result describes the supplied event list and does not establish why an event is absent.

The server binds to loopback. Use synthetic IDs and timestamps. It needs no API key, model, database, or real customer data. The integration test checks tool discovery, interleaved calls, malformed sequences, empty input, and schema validation through an MCP client.
