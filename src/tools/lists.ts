import { z } from "zod";
import type { ToolDef } from "./define.js";
import {
  anyObject,
  idempotencyKey,
  idList,
  job,
  list,
  page,
  perPage,
  plainId,
  selection,
  sortDirection,
} from "./schemas.js";

const id = plainId("List");
const name = z.string().min(1).max(100).describe("List name.");

const targetLists = z
  .array(z.string().min(1))
  .min(1)
  .max(100)
  .describe("The only lists each selected record will be in afterwards.");

export const listTools: ToolDef[] = [
  {
    name: "getprospect.lists.list",
    title: "List Lists",
    description:
      "List people and company lists with their record counts, most recently updated first. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/lists",
    input: {
      type: z.enum(["people", "companies"]).optional().describe("List kind."),
      owner: z.string().max(64).optional().describe("me or a user id."),
      query: z.string().max(100).optional().describe("Substring of the name."),
      sort_by: z
        .enum(["name", "records_count", "owner", "created_at", "updated_at"])
        .optional()
        .describe("Sort column."),
      sort_direction: sortDirection,
      include_saved_views: z
        .boolean()
        .optional()
        .describe("Also report all-saved and unlisted views in metadata."),
      page,
      per_page: perPage(100, 25),
    },
    query: [
      "type",
      "owner",
      "query",
      "sort_by",
      "sort_direction",
      "include_saved_views",
      "page",
      "per_page",
    ],
    list: true,
    output: list,
  },
  {
    name: "getprospect.lists.get",
    title: "Get List",
    description: "Read one list and its record count. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/lists/{id}",
    input: { id },
    output: list,
  },
  {
    name: "getprospect.lists.create",
    title: "Create List",
    description:
      "Create an empty people or company list. A taken name fails with the existing list id. Free.",
    kind: "create",
    method: "POST",
    path: "/v2/lists",
    input: {
      name,
      type: z.enum(["people", "companies"]).describe("List kind."),
    },
    output: list,
  },
  {
    name: "getprospect.lists.update",
    title: "Rename List",
    description: "Rename a list. Free.",
    kind: "destroy",
    method: "PATCH",
    path: "/v2/lists/{id}",
    input: { id, name },
    output: list,
  },
  {
    name: "getprospect.lists.delete",
    title: "Delete List",
    description:
      "Move one list to Trash, restorable for 90 days. with_records also trashes its people or companies. May return a running job.",
    kind: "destroy",
    method: "DELETE",
    path: "/v2/lists/{id}",
    input: {
      id,
      with_records: z
        .boolean()
        .optional()
        .describe("Also move the records to Trash (default false)."),
      idempotency_key: idempotencyKey,
    },
    query: ["with_records"],
    output: job,
  },
  {
    name: "getprospect.lists.addContacts",
    title: "Add People to List",
    description:
      "Add saved people to one people list. Saves and charges nothing; unsaved ids come back as not_saved.",
    kind: "write",
    method: "POST",
    path: "/v2/people/lists/add",
    input: {
      list_id: plainId("People list"),
      ids: idList("Saved person", 500),
    },
    output: anyObject,
  },
  {
    name: "getprospect.lists.removeContacts",
    title: "Remove People from List",
    description: "Take people out of one list. They stay saved. Free.",
    kind: "destroy",
    method: "POST",
    path: "/v2/people/lists/remove",
    input: { list_id: plainId("People list"), ids: idList("Person", 500) },
    output: anyObject,
  },
  {
    name: "getprospect.lists.setContacts",
    title: "Set People's Lists",
    description:
      "Replace the list memberships of selected saved people: they leave every list not named. Select by ids or filters; may return a running job. Free.",
    kind: "destroy",
    method: "POST",
    path: "/v2/people/lists/set",
    input: {
      ...selection("people", 25000),
      list_ids: targetLists,
      idempotency_key: idempotencyKey,
    },
    output: job,
  },
  {
    name: "getprospect.lists.removeCompanies",
    title: "Remove Companies from List",
    description: "Take companies out of one list. They stay saved. Free.",
    kind: "destroy",
    method: "POST",
    path: "/v2/companies/lists/remove",
    input: { list_id: plainId("Company list"), ids: idList("Company", 500) },
    output: anyObject,
  },
  {
    name: "getprospect.lists.setCompanies",
    title: "Set Companies' Lists",
    description:
      "Replace the list memberships of selected saved companies: they leave every list not named. Select by ids or filters; may return a running job. Free.",
    kind: "destroy",
    method: "POST",
    path: "/v2/companies/lists/set",
    input: {
      ...selection("companies", 25000),
      list_ids: targetLists,
      idempotency_key: idempotencyKey,
    },
    output: job,
  },
];
