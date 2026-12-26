/** Error codes returned by the GetProspect client. */
export type GetProspectErrorCode =
  | "UNAUTHORIZED"
  | "INSUFFICIENT_CREDITS"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "VALIDATION_ERROR"
  | "SERVER_ERROR"
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "UNKNOWN";

export class GetProspectClientError extends Error {
  constructor(
    message: string,
    public readonly code: GetProspectErrorCode,
    public readonly status?: number,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = "GetProspectClientError";
  }
}

export interface GetProspectConfig {
  apiKey: string;
  baseUrl: string;
}
