/**
 * Optional filtering of the tool list, so a client can load only what it needs.
 */

import type { McpServer } from "@modelcontextprotocol/server";
import { registerTool, type ToolDef } from "./define.js";

export interface ToolOptions {
  toolsets: ReadonlySet<string>;
  readOnly: boolean;
}

/** Read GETPROSPECT_TOOLSETS and GETPROSPECT_READ_ONLY. Unknown groups throw. */
export function readToolOptions(
  groups: readonly string[],
  env: NodeJS.ProcessEnv = process.env
): ToolOptions {
  const names = (env["GETPROSPECT_TOOLSETS"] ?? "")
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
  const unknown = names.filter((name) => !groups.includes(name));
  if (unknown.length > 0) {
    throw new Error(
      `Unknown GETPROSPECT_TOOLSETS group(s): ${unknown.join(", ")}. ` +
        `Valid groups: ${groups.join(", ")}.`
    );
  }
  return {
    toolsets: new Set(names.length > 0 ? names : groups),
    readOnly: env["GETPROSPECT_READ_ONLY"] === "true",
  };
}

/** Register the selected groups, in the order given. */
export function registerToolGroups(
  server: McpServer,
  groups: Record<string, readonly ToolDef[]>,
  options: ToolOptions
): void {
  for (const [group, tools] of Object.entries(groups)) {
    if (!options.toolsets.has(group)) continue;
    for (const def of tools) {
      // A tool with spend flags is read-only once those flags are removed.
      if (options.readOnly && def.kind !== "read") continue;
      registerTool(server, def, options.readOnly);
    }
  }
}
