/**
 * HTTP client for the GetProspect v2 API.
 *
 * Responses use a `{ success, data, metadata, errors }` envelope. Request
 * bodies and query strings can hold personal data, so nothing here is logged.
 */

import {
  FETCH_TIMEOUT_MS,
  MAX_RETRIES,
  MAX_RETRY_WAIT_MS,
} from "../constants.js";
import {
  GetProspectClientError,
  type GetProspectConfig,
  type GetProspectErrorCode,
} from "./types.js";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type QueryValue = string | number | boolean | string[];

export interface RequestOptions {
  method: HttpMethod;
  /** Path with `{name}` placeholders, for example `/v2/lists/{id}`. */
  path: string;
  params?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  /**
   * Whether repeating the request is harmless. Without it only a 429 is
   * retried, because a 429 means nothing was processed.
   */
  retrySafe: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface ApiError {
  name?: string;
  message?: string;
  payload?: Record<string, unknown> | null;
}

export interface ApiResponse {
  data: unknown;
  metadata: Record<string, unknown>;
  errors: ApiError[];
}

const STATUS_CODES: Record<number, GetProspectErrorCode> = {
  400: "VALIDATION_ERROR",
  401: "UNAUTHORIZED",
  402: "INSUFFICIENT_CREDITS",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  408: "TIMEOUT",
  409: "CONFLICT",
  429: "RATE_LIMITED",
};

const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);

/** Error context worth showing the caller. */
const PAYLOAD_KEYS = [
  "code",
  "field",
  "suggested_values",
  "existing_id",
  "job_id",
  "remaining",
  "reset_seconds",
  "reset_at",
  "upgrade_url",
  "top_up_url",
];

/** Replace `{name}` placeholders with URL-encoded values. */
export function buildPath(
  path: string,
  params: Record<string, string> = {}
): string {
  return path.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const value = params[name];
    // "." and ".." survive encoding and would be resolved as path segments.
    if (!value || value === "." || value === "..") {
      throw new GetProspectClientError(
        `Invalid value for path parameter "${name}".`,
        "VALIDATION_ERROR"
      );
    }
    return encodeURIComponent(value);
  });
}

function parseEnvelope(text: string): Record<string, unknown> | undefined {
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

function describeError(error: ApiError): string {
  const context = PAYLOAD_KEYS.flatMap((key) => {
    const value = error.payload?.[key];
    return value === undefined || value === null
      ? []
      : [`${key}=${JSON.stringify(value)}`];
  });
  const head = [error.name, error.message].filter(Boolean).join(": ");
  return context.length > 0 ? `${head} (${context.join(", ")})` : head;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class GetProspectClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(
    config: GetProspectConfig,
    private readonly backoffMs = 500
  ) {
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
  }

  /** Send a request, retrying where that cannot repeat a side effect. */
  async request(options: RequestOptions): Promise<ApiResponse> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.send(options);
      } catch (error) {
        const wait = this.retryDelay(error, options.retrySafe, attempt);
        if (wait === undefined) throw error;
        await sleep(wait);
      }
    }
  }

  private retryDelay(
    error: unknown,
    retrySafe: boolean,
    attempt: number
  ): number | undefined {
    if (attempt >= MAX_RETRIES || !(error instanceof GetProspectClientError)) {
      return undefined;
    }
    const { status, code, retryAfterSeconds } = error;
    const transient =
      code === "NETWORK_ERROR" ||
      (status !== undefined && RETRYABLE_STATUSES.has(status));
    if (!transient || (status !== 429 && !retrySafe)) return undefined;
    const wait =
      retryAfterSeconds === undefined
        ? this.backoffMs * 2 ** attempt
        : retryAfterSeconds * 1000;
    return wait > MAX_RETRY_WAIT_MS ? undefined : wait;
  }

  private async send(options: RequestOptions): Promise<ApiResponse> {
    const url = new URL(
      `${this.baseUrl}${buildPath(options.path, options.params)}`
    );
    for (const [key, value] of Object.entries(options.query ?? {})) {
      for (const item of Array.isArray(value) ? value : [value]) {
        url.searchParams.append(key, String(item));
      }
    }

    const headers: Record<string, string> = {
      ...options.headers,
      "x-api-key": this.apiKey,
      Accept: "application/json",
    };
    const timeout = AbortSignal.timeout(options.timeoutMs ?? FETCH_TIMEOUT_MS);
    const init: RequestInit = {
      method: options.method,
      headers,
      // A redirect could carry the API key to another host.
      redirect: "manual",
      signal: options.signal
        ? AbortSignal.any([timeout, options.signal])
        : timeout,
    };
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(options.body);
    }

    let response: Response;
    let text: string;
    try {
      response = await fetch(url, init);
      text = await response.text();
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      if (name === "TimeoutError" || name === "AbortError") {
        throw new GetProspectClientError(
          "The request timed out or was cancelled.",
          "TIMEOUT"
        );
      }
      throw new GetProspectClientError(
        `Network error: ${error instanceof Error ? error.message : "unknown"}`,
        "NETWORK_ERROR"
      );
    }

    return this.readResponse(response, text);
  }

  private readResponse(response: Response, text: string): ApiResponse {
    const { status } = response;
    const envelope = parseEnvelope(text);
    const errors = Array.isArray(envelope?.["errors"])
      ? (envelope["errors"] as ApiError[])
      : [];
    const retryHeader = response.headers.get("retry-after");
    const retryAfter =
      retryHeader !== null && /^\d+$/.test(retryHeader)
        ? Number(retryHeader)
        : undefined;

    if (!response.ok) {
      const detail = errors.map(describeError).join("; ");
      const code =
        STATUS_CODES[status] ?? (status >= 500 ? "SERVER_ERROR" : "UNKNOWN");
      const message =
        status >= 300 && status < 400
          ? `Refused to follow a redirect (HTTP ${String(status)}). Check GETPROSPECT_API_BASE_URL.`
          : `HTTP ${String(status)}${detail ? `: ${detail}` : ""}`;
      throw new GetProspectClientError(message, code, status, retryAfter);
    }

    if (text.trim() === "") return { data: null, metadata: {}, errors: [] };
    if (!envelope) {
      throw new GetProspectClientError(
        "The GetProspect API returned a response that is not JSON.",
        "UNKNOWN",
        status
      );
    }
    const metadata = {
      ...(envelope["metadata"] as Record<string, unknown> | undefined),
      ...(retryAfter !== undefined && { retry_after: retryAfter }),
    };
    return { data: envelope["data"] ?? null, metadata, errors };
  }
}
