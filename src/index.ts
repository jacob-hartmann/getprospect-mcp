#!/usr/bin/env node
/**
 * GetProspect MCP server. stdio by default; set MCP_TRANSPORT=http for
 * Streamable HTTP. All logging goes to stderr.
 */

import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { getHttpServerConfig } from "./server/config.js";
import {
  createServer,
  SERVER_NAME,
  SERVER_VERSION,
} from "./server/create-server.js";
import { getToolOptions } from "./tools/index.js";

async function main(): Promise<void> {
  const transport = process.env["MCP_TRANSPORT"] ?? "stdio";
  // Fail at startup, not on the first connection, when a toolset is unknown.
  getToolOptions();
  console.error(
    `[${SERVER_NAME}] Starting v${SERVER_VERSION} (${transport} transport)`
  );

  if (transport === "http") {
    const { startHttpServer } = await import("./server/http-server.js");
    await startHttpServer(getHttpServerConfig());
    return;
  }

  const handle = serveStdio(createServer);
  const shutdown = (): void => {
    void handle.close();
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

main().catch((error: unknown) => {
  console.error(
    `[${SERVER_NAME}] Fatal error: ${error instanceof Error ? error.message : String(error)}`
  );
  process.exit(1);
});
