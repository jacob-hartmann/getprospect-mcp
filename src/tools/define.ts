/**
 * A tool is one API operation described as data. This file turns that
 * description into the MCP registration and the HTTP request.
 */

import type { CallToolResult, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { SLOW_FETCH_TIMEOUT_MS } from "../constants.js";
import { createClient } from "../getprospect/auth.js";
import {
  type ApiResponse,
  type HttpMethod,
  type QueryValue,
  type RequestOptions,
} from "../getprospect/client.js";
import { GetProspectClientError } from "../getprospect/types.js";

/** Behaviour class, mapped to the four MCP annotations. */
export type ToolKind =
  /** Changes nothing. */
  | "read"
  /** Adds or sets something; repeating it has no further effect. */
  | "write"
  /** Each call creates or sends something new. */
  | "create"
  /** Removes or overwrites; repeating it has no further effect. */
  | "destroy"
  /** Removes or overwrites, and each call does so again. */
  | "replace";

const ANNOTATIONS: Record<
  ToolKind,
  { readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean }
> = {
  read: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
  write: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
  create: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
  },
  destroy: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
  replace: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
  },
};

export interface ToolDef {
  name: string;
  title: string;
  description: string;
  kind: ToolKind;
  method: HttpMethod;
  path: string;
  input?: z.ZodRawShape;
  /** Inputs sent in the query string. Path and header inputs are inferred. */
  query?: string[];
  /** Body inputs that the API expects inside a `data` object. */
  data?: string[];
  /**
   * Every call can spend credits, money or an allowance, so it is repeated only
   * after a 429, whatever the method.
   */
  spends?: boolean;
  /** Flags that spend credits or wallet money. Read-only mode removes them. */
  spend?: string[];
  /** Whether the response `data` is an array. */
  list?: boolean;
  /** Schema of `data`, or of one item when `list` is set. */
  output: z.ZodType;
  /** Allow the long timeout. */
  slow?: boolean;
}

const apiErrors = z
  .array(z.looseObject({ name: z.string().optional() }))
  .optional()
  .describe("Problems reported with a successful status, such as NOT_FOUND.");

const metadata = z
  .looseObject({})
  .describe("Vendor metadata: timestamps, match details and credit balances.");

export function outputSchema(def: ToolDef): z.ZodType {
  return def.list
    ? z.looseObject({
        items: z.array(def.output.nullable()),
        pagination: z
          .looseObject({})
          .optional()
          .describe("Page numbers, or next_cursor and has_more."),
        metadata,
        errors: apiErrors,
      })
    : z.looseObject({
        data: def.output.nullable(),
        metadata,
        errors: apiErrors,
      });
}

/** Map validated tool arguments onto the HTTP request. */
export function buildRequest(
  def: ToolDef,
  args: Record<string, unknown>
): RequestOptions {
  const params: Record<string, string> = {};
  const query: Record<string, QueryValue> = {};
  const headers: Record<string, string> = {};
  const body: Record<string, unknown> = {};
  const data: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(args)) {
    if (value === undefined) continue;
    if (def.path.includes(`{${key}}`)) params[key] = value as string;
    else if (def.query?.includes(key)) query[key] = value as QueryValue;
    else if (key === "idempotency_key") {
      headers["Idempotency-Key"] = value as string;
    } else if (def.data?.includes(key)) data[key] = value;
    else body[key] = value;
  }
  if (def.data) body["data"] = data;

  const flagged = def.spend?.some((flag) => args[flag] === true) ?? false;
  const spends = def.spends === true || flagged;
  const takesBody =
    def.method !== "GET" &&
    def.method !== "DELETE" &&
    Object.keys(def.input ?? {}).some(
      (key) => key !== "idempotency_key" && !def.path.includes(`{${key}}`)
    );
  return {
    method: def.method,
    path: def.path,
    params,
    query,
    headers,
    ...(takesBody && { body }),
    retrySafe: !spends && (def.method !== "POST" || def.kind === "read"),
    ...((def.slow === true || flagged) && { timeoutMs: SLOW_FETCH_TIMEOUT_MS }),
  };
}

function shapeResult(
  def: ToolDef,
  response: ApiResponse
): Record<string, unknown> {
  const { pagination, ...rest } = response.metadata;
  const errors = response.errors.length > 0 && { errors: response.errors };
  if (!def.list) {
    return { data: response.data, metadata: response.metadata, ...errors };
  }
  const isList = Array.isArray(response.data);
  return {
    items: isList ? response.data : [],
    // Keep a value that is not the expected array instead of dropping it.
    ...(!isList && response.data !== null && { data: response.data }),
    ...(pagination !== undefined && { pagination }),
    metadata: rest,
    ...errors,
  };
}

/**
 * A successful call must never look like a failed one, or a write gets
 * repeated. The SDK rejects structured content that does not match the output
 * schema, so mismatching values become null there. The text keeps everything.
 */
export function fitResult(
  schema: z.ZodType,
  result: Record<string, unknown>
): CallToolResult {
  const raw = JSON.stringify(result);
  const content = [{ type: "text" as const, text: raw }];
  const parsed = schema.safeParse(result);
  if (parsed.success) return { content, structuredContent: result };

  const fitted = structuredClone(result);
  for (const { path } of parsed.error.issues) {
    let target: unknown = fitted;
    for (const key of path.slice(0, -1)) {
      target = (target as Record<PropertyKey, unknown> | null)?.[key];
    }
    const last = path.at(-1);
    if (last !== undefined && typeof target === "object" && target !== null) {
      (target as Record<PropertyKey, unknown>)[last] = null;
    }
  }
  if (schema.safeParse(fitted).success) {
    return { content, structuredContent: fitted };
  }
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: `The request succeeded. Do not repeat it. The response has an unexpected shape:\n${raw}`,
      },
    ],
  };
}

const NEXT_STEPS: Partial<Record<GetProspectClientError["code"], string>> = {
  UNAUTHORIZED: "Check GETPROSPECT_API_KEY.",
  INSUFFICIENT_CREDITS:
    "Do not retry. Check getprospect.account.credits and ask the user to top up.",
  FORBIDDEN:
    "The key's user or plan does not allow this. Check getprospect.validate.",
  NOT_FOUND: "Check the id; list or search first.",
  CONFLICT: "Read the current state before trying again.",
  RATE_LIMITED:
    "Wait before retrying; getprospect.account.rateLimits shows the windows.",
  VALIDATION_ERROR: "Fix the input and try again.",
};

/** Turn a failure into a message that says what to do next. */
export function errorMessage(error: unknown, request?: RequestOptions): string {
  if (!(error instanceof GetProspectClientError)) {
    return error instanceof Error ? error.message : "Unknown error";
  }
  const uncertain = ["TIMEOUT", "NETWORK_ERROR", "SERVER_ERROR"].includes(
    error.code
  );
  const next =
    NEXT_STEPS[error.code] ??
    (uncertain && request && !request.retrySafe
      ? "The request may have been processed. Check the result or your credits before repeating it."
      : "Try again later.");
  const wait =
    error.retryAfterSeconds === undefined
      ? ""
      : ` Retry after ${String(error.retryAfterSeconds)} seconds.`;
  return `[${error.code}] ${error.message}${wait} ${next}`;
}

/** A write answered with a 2xx we cannot read still happened. */
function succeededUnreadable(
  def: ToolDef,
  request: RequestOptions | undefined,
  error: unknown
): string | undefined {
  if (!(error instanceof GetProspectClientError) || !request) return undefined;
  const { status = 0 } = error;
  const changes = def.kind !== "read" || !request.retrySafe;
  if (!changes || status < 200 || status >= 300) return undefined;
  return (
    `The request succeeded (HTTP ${String(status)}). Do not repeat it. ` +
    `The response could not be read: ${error.message}`
  );
}

export function registerTool(
  server: McpServer,
  def: ToolDef,
  readOnlyMode = false
): void {
  let shape = def.input ?? {};
  let { kind } = def;
  if (def.spend) {
    if (readOnlyMode) {
      shape = Object.fromEntries(
        Object.entries(shape).filter(([key]) => !def.spend?.includes(key))
      );
    } else {
      kind = "write";
    }
  }

  const output = outputSchema(def);
  server.registerTool(
    def.name,
    {
      title: def.title,
      description: def.description,
      inputSchema: z.strictObject(shape),
      outputSchema: output,
      annotations: { ...ANNOTATIONS[kind], openWorldHint: true },
    },
    async (args, ctx) => {
      let request: RequestOptions | undefined;
      try {
        request = buildRequest(def, args);
        const response = await createClient().request({
          ...request,
          signal: ctx.mcpReq.signal,
        });
        return fitResult(output, shapeResult(def, response));
      } catch (error) {
        return {
          content: [
            {
              type: "text" as const,
              text:
                succeededUnreadable(def, request, error) ??
                errorMessage(error, request),
            },
          ],
          isError: true,
        };
      }
    }
  );
}
