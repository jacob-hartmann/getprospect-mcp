/** Configuration for the HTTP transport. */

import { DEFAULT_SERVER_PORT } from "../constants.js";

export interface HttpServerConfig {
  host: string;
  port: number;
}

export function getHttpServerConfig(): HttpServerConfig {
  const host = process.env["MCP_SERVER_HOST"] ?? "127.0.0.1";
  const port = parseInt(
    process.env["MCP_SERVER_PORT"] ?? DEFAULT_SERVER_PORT,
    10
  );
  return { host, port };
}
