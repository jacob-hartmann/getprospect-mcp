import { GETPROSPECT_API_BASE_URL } from "../constants.js";
import { GetProspectClient } from "./client.js";
import { GetProspectClientError, type GetProspectConfig } from "./types.js";

/** Read the API key and base URL from the environment. */
export function loadGetProspectConfig(): GetProspectConfig {
  const apiKey = process.env["GETPROSPECT_API_KEY"];
  if (!apiKey) {
    throw new GetProspectClientError(
      "GETPROSPECT_API_KEY environment variable is required. " +
        "Create a key at https://app.getprospect.com/api.",
      "UNAUTHORIZED"
    );
  }
  const baseUrl =
    process.env["GETPROSPECT_API_BASE_URL"] ?? GETPROSPECT_API_BASE_URL;
  return { apiKey, baseUrl };
}

/** A client configured from the environment. */
export function createClient(): GetProspectClient {
  return new GetProspectClient(loadGetProspectConfig());
}
