import { afterEach, describe, expect, it, vi } from "vitest";
import { loadGetProspectConfig } from "./getprospect/auth.js";
import {
  buildPath,
  GetProspectClient,
  type RequestOptions,
} from "./getprospect/client.js";
import { errorMessage } from "./tools/define.js";
import { fakeApi, type Reply } from "./test-helpers.js";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const ok = { body: { success: true, data: 1, metadata: {}, errors: [] } };
const get: RequestOptions = { method: "GET", path: "/v2/me", retrySafe: true };
const spend: RequestOptions = {
  method: "POST",
  path: "/v2/email/find",
  body: {},
  retrySafe: false,
};

const client = (): GetProspectClient =>
  new GetProspectClient(loadGetProspectConfig(), 1);

/** Reply with each entry in turn, repeating the last. */
function sequence(...replies: Reply[]) {
  let next = 0;
  return fakeApi(() => replies[Math.min(next++, replies.length - 1)] ?? ok);
}

const failure = (status: number, headers?: Record<string, string>): Reply => ({
  status,
  ...(headers && { headers }),
  body: {
    success: false,
    errors: [
      { name: "BOOM", message: "nope", payload: { code: "x", secret: "s" } },
    ],
  },
});

async function rejection(promise: Promise<unknown>) {
  return promise.then(
    () => expect.fail("expected a rejection"),
    (error: unknown) => error as Error & { code: string }
  );
}

describe("retries", () => {
  it.each([429, 502, 503, 504])(
    "retries %i on a safe request",
    async (status) => {
      const calls = sequence(failure(status), ok);
      await expect(client().request(get)).resolves.toMatchObject({ data: 1 });
      expect(calls).toHaveLength(2);
    }
  );

  it("never repeats a spending POST after a gateway or network error", async () => {
    const calls = sequence(failure(503), ok);
    await rejection(client().request(spend));
    expect(calls).toHaveLength(1);

    const fetch = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    vi.stubGlobal("fetch", fetch);
    const error = await rejection(client().request(spend));
    expect(error.code).toBe("NETWORK_ERROR");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(errorMessage(error, spend)).toContain("may have been processed");
  });

  it("repeats a spending POST after 429, which processed nothing", async () => {
    const calls = sequence(failure(429, { "retry-after": "0" }), ok);
    await client().request(spend);
    expect(calls).toHaveLength(2);
  });

  it("gives up after three attempts", async () => {
    const calls = sequence(failure(503));
    await rejection(client().request(get));
    expect(calls).toHaveLength(3);
  });

  it("reports a long Retry-After instead of waiting it out", async () => {
    const calls = sequence(failure(429, { "retry-after": "86400" }));
    const error = await rejection(client().request(get));
    expect(calls).toHaveLength(1);
    expect(errorMessage(error)).toContain("Retry after 86400 seconds");
  });
});

describe("responses", () => {
  it("treats an empty body as success", async () => {
    sequence({ status: 204 });
    await expect(client().request(get)).resolves.toEqual({
      data: null,
      metadata: {},
      errors: [],
    });
  });

  it("surfaces Retry-After on a successful response", async () => {
    sequence({ ...ok, headers: { "retry-after": "5" } });
    await expect(client().request(get)).resolves.toMatchObject({
      metadata: { retry_after: 5 },
    });
  });

  it("rejects a success that is not JSON", async () => {
    sequence({ body: "<html>" });
    expect((await rejection(client().request(get))).code).toBe("UNKNOWN");
  });

  it.each([
    [400, "VALIDATION_ERROR"],
    [401, "UNAUTHORIZED"],
    [402, "INSUFFICIENT_CREDITS"],
    [403, "FORBIDDEN"],
    [404, "NOT_FOUND"],
    [409, "CONFLICT"],
    [500, "SERVER_ERROR"],
    [418, "UNKNOWN"],
  ])("maps %i to %s with the vendor message", async (status, code) => {
    sequence(failure(status));
    const error = await rejection(client().request(spend));
    expect(error.code).toBe(code);
    expect(error.message).toContain('BOOM: nope (code="x")');
    expect(error.message).not.toContain("secret");
  });

  it("refuses redirects", async () => {
    const calls = sequence({
      status: 302,
      headers: { location: "https://elsewhere.example" },
    });
    const error = await rejection(client().request(get));
    expect(error.message).toContain("redirect");
    expect(calls).toHaveLength(1);
  });

  it("reports a timeout", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new DOMException("late", "TimeoutError"))
    );
    vi.stubEnv("GETPROSPECT_API_KEY", "test-key");
    expect((await rejection(client().request(spend))).code).toBe("TIMEOUT");
  });
});

describe("paths and configuration", () => {
  it("encodes path parameters and rejects dot segments", () => {
    expect(buildPath("/v2/lists/{id}", { id: "a/b?c" })).toBe(
      "/v2/lists/a%2Fb%3Fc"
    );
    expect(() => buildPath("/v2/lists/{id}", { id: ".." })).toThrow(/path/);
  });

  it("requires an API key and honours the base URL override", async () => {
    vi.stubEnv("GETPROSPECT_API_KEY", "");
    expect(() => loadGetProspectConfig()).toThrow(/GETPROSPECT_API_KEY/);

    const calls = sequence(ok);
    vi.stubEnv("GETPROSPECT_API_BASE_URL", "https://proxy.example/base/");
    await client().request(get);
    expect(calls[0]?.url.href).toBe("https://proxy.example/base/v2/me");
  });
});
