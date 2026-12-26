/**
 * Streamable HTTP transport, served statelessly for both 2026-07-28 and
 * 2025-era clients, behind security headers, rate limiting and Host/Origin
 * checks.
 */

import type { Server } from "node:http";
import {
  localhostHostValidation,
  localhostOriginValidation,
} from "@modelcontextprotocol/express";
import { toNodeHandler } from "@modelcontextprotocol/node";
import { createMcpHandler } from "@modelcontextprotocol/server";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import type { HttpServerConfig } from "./config.js";
import { isCorsAllowedPath } from "./cors.js";
import { createServer, SERVER_NAME } from "./create-server.js";

const RATE_LIMIT_MAX = 100;
const RATE_LIMIT_WINDOW_MS = 60_000;
const SHUTDOWN_TIMEOUT_MS = 5_000;
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

function internalError(res: express.Response): void {
  if (res.headersSent) return;
  res.status(500).json({
    jsonrpc: "2.0",
    error: { code: -32603, message: "Internal server error" },
    id: null,
  });
}

export function createHttpApp(host: string): {
  app: express.Express;
  close: () => Promise<void>;
} {
  const handler = createMcpHandler(createServer, {
    onerror: (error) => {
      console.error(`[${SERVER_NAME}] MCP error: ${error.message}`);
    },
  });
  const nodeHandler = toNodeHandler(handler);
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'none'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(
    "/mcp",
    rateLimit({
      windowMs: RATE_LIMIT_WINDOW_MS,
      limit: RATE_LIMIT_MAX,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: "Too many requests, please try again later" },
    })
  );

  // DNS rebinding protection. Browsers may only call from a local origin; the
  // Host check applies when bound to loopback, where the valid names are known.
  if (LOOPBACK_HOSTS.has(host)) app.use(localhostHostValidation());
  app.use(localhostOriginValidation());

  app.use((req, res, next) => {
    const { origin } = req.headers;
    if (!origin) {
      next();
      return;
    }
    if (!isCorsAllowedPath(req.path)) {
      res.status(403).json({ error: "Cross-origin requests not allowed" });
      return;
    }
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Accept, mcp-protocol-version, mcp-method, mcp-name"
    );
    res.setHeader("Access-Control-Max-Age", "86400");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use("/mcp", (_req, res, next) => {
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, private"
    );
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    next();
  });

  app.use(express.json({ limit: "100kb" }));

  app.all("/mcp", async (req, res) => {
    await nodeHandler(req, res, req.body);
  });

  app.use(
    (
      error: Error & { status?: number },
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      // Body parser errors carry a 4xx status. The message can quote the body,
      // so it is not logged.
      if (error.status && error.status < 500) {
        res.status(error.status).json({ error: "Invalid request body" });
        return;
      }
      console.error(`[${SERVER_NAME}] Unhandled error: ${error.name}`);
      internalError(res);
    }
  );

  return { app, close: () => handler.close() };
}

export async function startHttpServer(
  config: HttpServerConfig
): Promise<Server> {
  const { host, port } = config;
  const { app, close } = createHttpApp(host);

  const server = await new Promise<Server>((resolve, reject) => {
    // Express 5 passes listen errors, such as a taken port, to this callback.
    const listener = app.listen(port, host, (error) => {
      if (error) reject(error);
      else resolve(listener);
    });
  });
  console.error(
    `[${SERVER_NAME}] MCP endpoint: http://${host}:${String(port)}/mcp`
  );

  if (!LOOPBACK_HOSTS.has(host)) {
    console.error(
      `[${SERVER_NAME}] WARNING: this endpoint has no client authentication. ` +
        "Anyone who can reach the port can use the configured GetProspect account."
    );
  }

  const shutdown = (signal: string): void => {
    console.error(`[${SERVER_NAME}] Received ${signal}, shutting down`);
    setTimeout(() => process.exit(0), SHUTDOWN_TIMEOUT_MS).unref();
    server.close();
    void close();
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);

  return server;
}
