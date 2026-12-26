/** Builds the MCP server. One instance is created per connection. */

import { createRequire } from "node:module";
import { McpServer } from "@modelcontextprotocol/server";
import { registerPrompts } from "../prompts/index.js";
import { registerResources } from "../resources/index.js";
import { registerTools } from "../tools/index.js";

export const SERVER_NAME = "getprospect-mcp";

/** Lists that hold no account data and only change with the server version. */
const STATIC = { ttlMs: 3_600_000, cacheScope: "public" } as const;

/**
 * package.json is one level up from the bundle (dist/) and two from the source
 * file, so try both.
 */
function readVersion(): string {
  const require = createRequire(import.meta.url);
  for (const path of ["../package.json", "../../package.json"]) {
    try {
      return (require(path) as { version: string }).version;
    } catch {
      // Try the next location.
    }
  }
  return "0.0.0";
}

export const SERVER_VERSION = readVersion();

const INSTRUCTIONS =
  "GetProspect B2B prospecting. getprospect.validate tests the key. " +
  "Some calls spend email credits or wallet money, as their descriptions say: " +
  "check getprospect.account.credits and preview saves with getprospect.contacts.previewCredits, " +
  "and ask the user before bulk spending. Do not repeat a spending call that failed unclearly. " +
  "Searching is free: use getprospect.search.fast for exact filter values. " +
  "Deletes move records to Trash for 90 days. Results contain personal data.";

export function createServer(): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    {
      instructions: INSTRUCTIONS,
      cacheHints: {
        "server/discover": STATIC,
        "tools/list": STATIC,
        "prompts/list": STATIC,
        "resources/list": STATIC,
        "resources/templates/list": STATIC,
      },
    }
  );

  registerTools(server);
  registerResources(server);
  registerPrompts(server);

  return server;
}
