/** CORS is allowed on the MCP endpoint only. */

export function isCorsAllowedPath(requestPath: string): boolean {
  return requestPath === "/mcp" || requestPath.startsWith("/mcp/");
}
