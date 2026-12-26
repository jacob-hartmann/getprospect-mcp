import { z } from "zod";
import type { ToolDef } from "./define.js";
import { anyObject, idempotencyKey, job, page, perPage } from "./schemas.js";

const kind = z
  .enum(["person", "company", "list"])
  .describe("Which kind of deleted record.");
const search = z.string().max(200).optional().describe("Name prefix.");
const since = z
  .string()
  .optional()
  .describe("Only rows deleted on or after this ISO date.");

export const trashTools: ToolDef[] = [
  {
    name: "getprospect.trash.list",
    title: "List Trash",
    description:
      "List deleted people, companies or lists that can still be restored. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/trash",
    input: { kind, search, since, page, per_page: perPage(100, 25) },
    query: ["kind", "search", "since", "page", "per_page"],
    list: true,
    output: anyObject,
  },
  {
    name: "getprospect.trash.restore",
    title: "Restore from Trash",
    description:
      "Restore Trash rows of one kind by their Trash row ids, or all matching search and since. May return a running job.",
    kind: "write",
    method: "POST",
    path: "/v2/trash/restore",
    input: {
      kind,
      ids: z
        .array(z.string())
        .min(1)
        .max(25000)
        .optional()
        .describe("Row ids from getprospect.trash.list."),
      all: z.boolean().optional().describe("Restore everything matching."),
      search,
      since,
      idempotency_key: idempotencyKey,
    },
    output: job,
  },
];
