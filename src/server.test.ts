import { afterEach, describe, expect, it, vi } from "vitest";
import type { Client } from "@modelcontextprotocol/client";
import { z } from "zod";
import { connect, fakeApi } from "./test-helpers.js";
import { fitResult } from "./tools/define.js";

let client: Client | undefined;

afterEach(async () => {
  await client?.close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const ID = "66b0c1d2e3f4a5b6c7d8e9f0";
const envelope = (data: unknown, metadata = {}, errors: unknown[] = []) => ({
  body: { success: true, data, metadata, errors },
});

describe.each([
  ["2026-07-28", { versionNegotiation: { mode: "auto" as const } }],
  ["2025", undefined],
])("%s client over stdio", (_era, options) => {
  it("discovers the server and lists everything", async () => {
    client = await connect(options);
    expect(client.getServerVersion()?.name).toBe("getprospect-mcp");
    expect(client.getInstructions()).toContain("account.credits");
    expect((await client.listTools()).tools).toHaveLength(86);
    expect((await client.listPrompts()).prompts).toHaveLength(5);
    expect((await client.listResources()).resources).toHaveLength(2);
    expect(
      (await client.listResourceTemplates()).resourceTemplates
    ).toHaveLength(4);
  });
});

describe("results", () => {
  it("returns items with pagination beside them, as text too", async () => {
    fakeApi(() =>
      envelope([{ id: ID }], { pagination: { page: 1, total_pages: 3 } })
    );
    client = await connect();
    const result = await client.callTool({
      name: "getprospect.lists.list",
      arguments: {},
    });
    expect(result.structuredContent).toEqual({
      items: [{ id: ID }],
      pagination: { page: 1, total_pages: 3 },
      metadata: {},
    });
    expect(result.content).toEqual([
      { type: "text", text: JSON.stringify(result.structuredContent) },
    ]);
  });

  it("returns NOT_FOUND with a 200 as data, not an error", async () => {
    fakeApi(() => envelope(null, {}, [{ name: "NOT_FOUND" }]));
    client = await connect();
    const result = await client.callTool({
      name: "getprospect.companies.enrich",
      arguments: { domain: "example.com" },
    });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({
      data: null,
      errors: [{ name: "NOT_FOUND" }],
    });
  });

  it("sends the idempotency key as a header", async () => {
    const calls = fakeApi(() => envelope({ id: "j1" }));
    client = await connect();
    await client.callTool({
      name: "getprospect.lists.delete",
      arguments: { id: ID, idempotency_key: "key-1" },
    });
    expect(calls[0]?.headers.get("idempotency-key")).toBe("key-1");
    expect(calls[0]?.url.search).toBe("");
  });

  it("returns failures as tool errors with a next step", async () => {
    fakeApi(() => ({
      status: 402,
      body: { errors: [{ name: "CREDITS" }] },
    }));
    client = await connect();
    const result = await client.callTool({
      name: "getprospect.email.verify",
      arguments: { email: "jane.doe@example.com" },
    });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain("account.credits");
  });

  it("rejects unknown inputs instead of dropping them", async () => {
    const calls = fakeApi(() => envelope([]));
    client = await connect();
    const result = await client.callTool({
      name: "getprospect.search.leads",
      arguments: { filters: { persona: {} } },
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("toolsets", () => {
  const names = async (): Promise<string[]> => {
    client = await connect();
    return (await client.listTools()).tools.map((tool) => tool.name);
  };

  it("registers only the selected groups", async () => {
    vi.stubEnv("GETPROSPECT_TOOLSETS", " Lists ,trash");
    const list = await names();
    expect(list).toHaveLength(12);
    expect(list.every((n) => /\.(lists|trash)\./.test(n))).toBe(true);
  });

  it("rejects an unknown group and lists the valid ones", async () => {
    vi.stubEnv("GETPROSPECT_TOOLSETS", "lists,nope");
    const { getToolOptions } = await import("./tools/index.js");
    expect(getToolOptions).toThrow(/nope\. Valid groups: account, email/);
  });

  it("drops writes and spending inputs in read-only mode", async () => {
    vi.stubEnv("GETPROSPECT_READ_ONLY", "true");
    const calls = fakeApi(() => envelope([]));
    client = await connect();
    const { tools } = await client.listTools();
    expect(tools.every((tool) => tool.annotations?.readOnlyHint)).toBe(true);
    expect(tools.map((tool) => tool.name)).not.toContain(
      "getprospect.email.find"
    );
    const leads = tools.find((t) => t.name === "getprospect.search.leads");
    expect(Object.keys(leads?.inputSchema.properties ?? {})).not.toContain(
      "enrich_email"
    );
    const result = await client.callTool({
      name: "getprospect.search.leads",
      arguments: { filters: {}, enrich_email: true },
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  it("marks search with enrichment as not read-only", async () => {
    client = await connect();
    const { tools } = await client.listTools();
    const leads = tools.find((t) => t.name === "getprospect.search.leads");
    expect(leads?.annotations?.readOnlyHint).toBe(false);
  });
});

describe("resources", () => {
  it("reads each resource from the right operation", async () => {
    const calls = fakeApi(() => envelope([{ id: ID }]));
    client = await connect();
    for (const uri of [
      "getprospect://lists",
      "getprospect://properties",
      `getprospect://lists/${ID}`,
      `getprospect://lists/${ID}/contacts`,
      `getprospect://contacts/${ID}`,
      `getprospect://companies/${ID}`,
    ]) {
      const { contents } = await client.readResource({ uri });
      expect(contents[0]).toMatchObject({ uri, mimeType: "application/json" });
    }
    expect(calls.map((c) => `${c.method} ${c.url.pathname}`)).toEqual([
      "GET /v2/lists",
      "GET /v2/custom-fields",
      `GET /v2/lists/${ID}`,
      "POST /v2/people/search",
      `GET /v2/people/${ID}`,
      `GET /v2/companies/${ID}`,
    ]);
    // Reading a list must never reveal, and so never spend.
    expect(calls[3]?.body).toEqual({
      filters: { lists: { include: [ID] } },
      per_page: 100,
    });
  });

  it("reports missing records as resource not found", async () => {
    fakeApi((sent) =>
      sent.url.pathname.includes("people")
        ? envelope(null, {}, [{ name: "NOT_FOUND" }])
        : { status: 404, body: {} }
    );
    client = await connect();
    for (const uri of [
      `getprospect://contacts/${ID}`,
      `getprospect://lists/${ID}`,
      "getprospect://nothing",
    ]) {
      await expect(client.readResource({ uri })).rejects.toMatchObject({
        code: -32602,
      });
    }
  });

  it("completes list ids and returns none when the call fails", async () => {
    let status = 200;
    fakeApi(() => ({ status, body: { data: [{ id: "abc" }, { id: "xyz" }] } }));
    client = await connect();
    const complete = async (): Promise<string[]> =>
      (
        await client!.complete({
          ref: { type: "ref/resource", uri: "getprospect://lists/{id}" },
          argument: { name: "id", value: "a" },
        })
      ).completion.values;
    expect(await complete()).toEqual(["abc"]);
    status = 401;
    expect(await complete()).toEqual([]);
  });

  it("surfaces other failures with their cause", async () => {
    fakeApi(() => ({ status: 401, body: {} }));
    client = await connect();
    await expect(
      client.readResource({ uri: "getprospect://properties" })
    ).rejects.toThrow(/GETPROSPECT_API_KEY/);
  });
});

describe("prompts", () => {
  it("name only tools that exist", async () => {
    client = await connect();
    const tools = new Set((await client.listTools()).tools.map((t) => t.name));
    const { prompts } = await client.listPrompts();
    for (const prompt of prompts) {
      const args = Object.fromEntries(
        (prompt.arguments ?? []).map((a) => [a.name, "value"])
      );
      const { messages } = await client.getPrompt({
        name: prompt.name,
        arguments: args,
      });
      const text = JSON.stringify(messages);
      const named =
        text.match(/(?<![./])getprospect\.(?!com)[a-zA-Z_]+(\.[a-zA-Z_]+)*/g) ??
        [];
      expect(named.length, prompt.name).toBeGreaterThan(0);
      for (const name of named) expect(tools, prompt.name).toContain(name);
    }
  });
});

describe("shared filters", () => {
  it("are validated on tools that advertise them briefly", async () => {
    const calls = fakeApi(() => envelope({ id: "j1" }));
    client = await connect();
    const result = await client.callTool({
      name: "getprospect.contacts.saveSearch",
      arguments: { filters: { person_job_titel: { include: ["CTO"] } } },
    });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain("person_job_titel");
    expect(calls).toHaveLength(0);
  });
});

describe("unexpected response shapes", () => {
  it("never report a successful call as failed", async () => {
    fakeApi(() => envelope({ id: "j1", status: 7 }));
    client = await connect();
    await client.listTools();
    const call = () =>
      client!.callTool({
        name: "getprospect.jobs.get",
        arguments: { id: ID },
      });

    const fitted = await call();
    expect(fitted.isError).toBeFalsy();
    expect(fitted.structuredContent).toMatchObject({
      data: { id: "j1", status: null },
    });
    expect(JSON.stringify(fitted.content)).toContain('status\\":7');
    const hopeless = fitResult(z.looseObject({ id: z.string() }), { id: 1 });
    expect(hopeless.isError).toBe(true);
    expect(JSON.stringify(hopeless.content)).toContain("Do not repeat");
  });
});

describe("calls that spend or write", () => {
  const run = async (name: string, args: Record<string, unknown>) => {
    client = await connect();
    const result = await client.callTool({
      name: `getprospect.${name}`,
      arguments: args,
    });
    return { result, text: JSON.stringify(result.content) };
  };
  const email = "jane.doe@example.com";

  it.each([
    ["email.find_get", { full_name: "Jane Doe", domain: "example.com" }],
    ["email.verify_get", { email }],
    ["search.smartJobTitles", { job_titles: ["CTO"] }],
  ])("%s is not repeated after a gateway error", async (name, args) => {
    const calls = fakeApi(() => ({ status: 502, body: {} }));
    const { text } = await run(name, args);
    expect(calls).toHaveLength(1);
    expect(text).toContain("may have been processed");
  });

  it("reports an unreadable 2xx write as done", async () => {
    fakeApi(() => ({ body: "<html>" }));
    const { text } = await run("lists.create", { name: "a", type: "people" });
    expect(text).toContain("succeeded");
    expect(text).toContain("Do not repeat");
    expect(text).not.toContain("Try again");
  });

  it("keeps list data that is not an array", async () => {
    fakeApi(() => envelope({ total: 3 }));
    const { result } = await run("lists.list", {});
    expect(result.structuredContent).toMatchObject({
      items: [],
      data: { total: 3 },
    });
  });
});
