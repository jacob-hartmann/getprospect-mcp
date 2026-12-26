import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { Client, Tool } from "@modelcontextprotocol/client";
import { COVERAGE, type CoverageRow } from "./api-coverage.js";
import responses from "./__fixtures__/responses.json" with { type: "json" };
import { connect, fakeApi } from "./test-helpers.js";

const fixtures = responses as unknown as Record<
  string,
  { status: number; body: unknown }
>;

/** The vendor spec has no example for these two job starts. */
const JOB = { status: 202, body: { success: true, data: { id: "j1" } } };

const covered = COVERAGE.filter((row) => row.tool !== null);

/** The request the row describes, with path placeholders filled from args. */
function expected(row: CoverageRow) {
  const [method, path] = row.op.split(" ") as [string, string];
  return {
    method,
    path: path.replace(/\{(\w+)\}/g, (_m, key: string) =>
      String(row.args[key])
    ),
  };
}

let client: Client;
let tools: Tool[];

beforeAll(async () => {
  client = await connect();
  tools = (await client.listTools()).tools;
});
afterAll(() => client.close());
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("coverage manifest", () => {
  it("has 87 operations and one exclusion", () => {
    expect(new Set(COVERAGE.map((row) => row.op)).size).toBe(87);
    expect(
      COVERAGE.filter((row) => row.tool === null).map((row) => row.excluded)
    ).toEqual([expect.stringContaining("event stream")]);
  });

  it("maps every tool to exactly one operation and back", () => {
    expect(tools.map((tool) => tool.name).sort()).toEqual(
      covered.map((row) => `getprospect.${String(row.tool)}`).sort()
    );
  });

  it("annotates and documents every tool and input", () => {
    for (const tool of tools) {
      expect(tool.name).toMatch(/^[a-zA-Z0-9_.-]{1,64}$/);
      expect(tool.title, tool.name).toBeTruthy();
      expect(tool.outputSchema, tool.name).toBeDefined();
      expect(tool.annotations, tool.name).toEqual({
        readOnlyHint: expect.any(Boolean),
        destructiveHint: expect.any(Boolean),
        idempotentHint: expect.any(Boolean),
        openWorldHint: true,
      });
      for (const [name, schema] of Object.entries(
        tool.inputSchema.properties ?? {}
      )) {
        expect(schema, `${tool.name}.${name}`).toHaveProperty("description");
      }
    }
  });
});

describe.each(covered)("$op", (row) => {
  it("sends the right request and returns a valid result", async () => {
    const fixture = fixtures[row.op] ?? JOB;
    const calls = fakeApi(() => fixture);
    const name = `getprospect.${String(row.tool)}`;

    const tool = tools.find((t) => t.name === name);
    expect([...(tool?.inputSchema.required ?? [])].sort()).toEqual(
      [...row.required].sort()
    );

    // The client checks structuredContent against the declared outputSchema.
    const result = await client.callTool({ name, arguments: row.args });

    expect(result.content).not.toEqual([]);
    expect(result.isError, JSON.stringify(result.content)).toBeFalsy();
    expect(calls).toHaveLength(1);
    const [sent] = calls;
    const { method, path } = expected(row);
    expect(sent?.method).toBe(method);
    expect(sent?.url.pathname).toBe(path);
    expect(sent?.headers.get("x-api-key")).toBe("test-key");

    const query: Record<string, string | string[]> = {};
    for (const key of new Set(sent?.url.searchParams.keys())) {
      const values = sent?.url.searchParams.getAll(key) ?? [];
      query[key] = values.length > 1 ? values : String(values[0]);
    }
    expect(query).toEqual(row.query ?? {});
    expect(sent?.body).toEqual(row.body);
  });
});
