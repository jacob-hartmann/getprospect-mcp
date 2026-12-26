/** Test-only: an in-process MCP client and a fake GetProspect API. */

import { Client, type ClientOptions } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { vi } from "vitest";
import { createServer } from "./server/create-server.js";

export interface Sent {
  method: string;
  url: URL;
  headers: Headers;
  body: unknown;
}

export interface Reply {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Replace fetch with a fake API and record every request. */
export function fakeApi(reply: (sent: Sent) => Reply): Sent[] {
  const calls: Sent[] = [];
  vi.stubEnv("GETPROSPECT_API_KEY", "test-key");
  vi.stubGlobal("fetch", (url: URL, init: RequestInit) => {
    const sent: Sent = {
      method: init.method ?? "GET",
      url,
      headers: new Headers(init.headers),
      body: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
    };
    calls.push(sent);
    const { status = 200, body, headers } = reply(sent);
    const text =
      typeof body === "string" || body === undefined
        ? (body ?? null)
        : JSON.stringify(body);
    return Promise.resolve(
      new Response(text, { status, ...(headers && { headers }) })
    );
  });
  return calls;
}

/** A client talking to a fresh server over the stdio serving path. */
export async function connect(options?: ClientOptions): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  serveStdio(createServer, { transport: serverSide });
  const client = new Client({ name: "test", version: "1.0.0" }, options);
  await client.connect(clientSide);
  return client;
}
