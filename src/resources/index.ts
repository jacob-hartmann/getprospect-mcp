/** MCP resources: the lists and single objects worth attaching as context. */

import {
  ResourceNotFoundError,
  ResourceTemplate,
  type CacheHint,
  type McpServer,
  type ReadResourceResult,
  type ResourceMetadata,
} from "@modelcontextprotocol/server";
import { createClient } from "../getprospect/auth.js";
import type { RequestOptions } from "../getprospect/client.js";
import { GetProspectClientError } from "../getprospect/types.js";
import { errorMessage } from "../tools/define.js";

/** Account data: only the requesting client may cache it, and briefly. */
const PRIVATE = { ttlMs: 60_000, cacheScope: "private" } as const;

const json = (
  title: string,
  description: string
): ResourceMetadata & { cacheHint: CacheHint } => ({
  title,
  description,
  mimeType: "application/json",
  cacheHint: PRIVATE,
});

type Read = Omit<RequestOptions, "retrySafe">;

async function read(uri: URL, request: Read): Promise<ReadResourceResult> {
  try {
    const { data, metadata, errors } = await createClient().request({
      ...request,
      retrySafe: true,
    });
    // The API reports a missing record as a 200 with a NOT_FOUND error.
    if (data === null && errors.some((e) => e.name === "NOT_FOUND")) {
      throw new ResourceNotFoundError(uri.href);
    }
    return {
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify({ data, metadata }, null, 2),
        },
      ],
    };
  } catch (error) {
    if (error instanceof ResourceNotFoundError) throw error;
    if (error instanceof GetProspectClientError && error.code === "NOT_FOUND") {
      throw new ResourceNotFoundError(uri.href);
    }
    throw new Error(errorMessage(error), { cause: error });
  }
}

/** List ids for completion. A failure means no suggestions. */
async function completeListId(prefix: string): Promise<string[]> {
  try {
    const { data } = await createClient().request({
      method: "GET",
      path: "/v2/lists",
      query: { per_page: 100 },
      retrySafe: true,
    });
    return (data as { id: string }[])
      .map((list) => list.id)
      .filter((id) => id.startsWith(prefix));
  } catch {
    return [];
  }
}

function template(
  pattern: string,
  complete?: (value: string) => Promise<string[]>
): ResourceTemplate {
  return new ResourceTemplate(pattern, {
    list: undefined,
    ...(complete && { complete: { id: complete } }),
  });
}

export function registerResources(server: McpServer): void {
  server.registerResource(
    "lists",
    "getprospect://lists",
    json("Lists", "People and company lists with record counts (first 100)."),
    (uri) =>
      read(uri, {
        method: "GET",
        path: "/v2/lists",
        query: { per_page: 100 },
      })
  );

  server.registerResource(
    "properties",
    "getprospect://properties",
    json("Custom Fields", "The workspace's person and company custom fields."),
    (uri) => read(uri, { method: "GET", path: "/v2/custom-fields" })
  );

  server.registerResource(
    "list",
    template("getprospect://lists/{id}", completeListId),
    json("List", "One list and its record count."),
    (uri, { id }) =>
      read(uri, {
        method: "GET",
        path: "/v2/lists/{id}",
        params: { id: String(id) },
      })
  );

  server.registerResource(
    "list-contacts",
    template("getprospect://lists/{id}/contacts", completeListId),
    json("List Contacts", "The first 100 people of one people list."),
    (uri, { id }) =>
      read(uri, {
        method: "POST",
        path: "/v2/people/search",
        // No enrich flags, so reading never spends credits.
        body: {
          filters: { lists: { include: [String(id)] } },
          per_page: 100,
        },
      })
  );

  for (const [name, title, path] of [
    ["contact", "Person", "/v2/people/{id}"],
    ["company", "Company", "/v2/companies/{id}"],
  ] as const) {
    const collection = name === "contact" ? "contacts" : "companies";
    server.registerResource(
      name,
      template(`getprospect://${collection}/{id}`),
      json(title, `One ${title.toLowerCase()} by id.`),
      (uri, { id }) =>
        read(uri, { method: "GET", path, params: { id: String(id) } })
    );
  }
}
