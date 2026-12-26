import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { request } from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  Client,
  StreamableHTTPClientTransport,
  type ClientOptions,
} from "@modelcontextprotocol/client";
import { getHttpServerConfig } from "./server/config.js";
import { startHttpServer } from "./server/http-server.js";

let server: Server;
let port: number;

beforeAll(async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  server = await startHttpServer({ host: "127.0.0.1", port: 0 });
  port = (server.address() as AddressInfo).port;
});
afterAll(() => {
  server.close();
  vi.restoreAllMocks();
});

/** node:http, because fetch refuses to set Host. */
function send(
  method: string,
  headers: Record<string, string> = {},
  body = "",
  path = "/mcp"
): Promise<{ status: number; headers: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const req = request(
      { host: "127.0.0.1", port, method, path, headers },
      (res) => {
        res.resume();
        res.on("end", () => {
          resolve({ status: res.statusCode ?? 0, headers: res.headers });
        });
      }
    );
    req.on("error", reject);
    req.end(body);
  });
}

describe.each<[string, ClientOptions]>([
  ["2026-07-28", { versionNegotiation: { mode: "auto" } }],
  ["2025", {}],
])("%s client over HTTP", (_era, options) => {
  it("lists tools without a session", async () => {
    const client = new Client({ name: "test", version: "1.0.0" }, options);
    await client.connect(
      new StreamableHTTPClientTransport(
        new URL(`http://127.0.0.1:${String(port)}/mcp`)
      )
    );
    expect((await client.listTools()).tools).toHaveLength(86);
    await client.close();
  });
});

describe("hardening", () => {
  it("sets security and no-store headers", async () => {
    const res = await send("OPTIONS", { origin: "http://localhost:3000" });
    expect(res.status).toBe(204);
    expect(res.headers).toMatchObject({
      "access-control-allow-origin": "http://localhost:3000",
      "x-content-type-options": "nosniff",
    });
    const plain = await send("GET");
    expect(plain.headers["cache-control"]).toContain("no-store");
    expect(plain.headers).toHaveProperty("ratelimit-policy");
  });

  it.each([
    ["a foreign Host", { host: "evil.example" }],
    ["a foreign Origin", { origin: "https://evil.example" }],
  ])("rejects %s", async (_what, headers) => {
    expect((await send("POST", headers)).status).toBe(403);
  });

  it("allows cross-origin requests on the MCP endpoint only", async () => {
    const res = await send(
      "GET",
      { origin: "http://localhost:3000" },
      "",
      "/other"
    );
    expect(res.status).toBe(403);
  });

  it("limits the body size and rejects bad JSON", async () => {
    const headers = { "content-type": "application/json" };
    const big = JSON.stringify({ pad: "x".repeat(110_000) });
    expect((await send("POST", headers, big)).status).toBe(413);
    expect((await send("POST", headers, "{")).status).toBe(400);
  });

  it("defaults to loopback", () => {
    expect(getHttpServerConfig()).toEqual({ host: "127.0.0.1", port: 3000 });
  });
});
