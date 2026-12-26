/** Default GetProspect API base URL. */
export const GETPROSPECT_API_BASE_URL = "https://api.getprospect.com";

/** Timeout for one API request. */
export const FETCH_TIMEOUT_MS = 30_000;

/** Timeout for lookups the vendor says can run for more than a minute (email search, phone find). */
export const SLOW_FETCH_TIMEOUT_MS = 150_000;

/** Retries after the first attempt, for retryable failures only. */
export const MAX_RETRIES = 2;

/** A longer Retry-After is reported to the caller instead of being waited out. */
export const MAX_RETRY_WAIT_MS = 30_000;

/** Default port for the HTTP server. */
export const DEFAULT_SERVER_PORT = "3000";
