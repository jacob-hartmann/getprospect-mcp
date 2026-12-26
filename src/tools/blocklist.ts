import { z } from "zod";
import type { ToolDef } from "./define.js";
import {
  anyObject,
  buckets,
  identifier,
  page,
  perPage,
  plainId,
} from "./schemas.js";

const listInput = {
  query: z
    .string()
    .min(2)
    .max(100)
    .optional()
    .describe("Substring of the name (people) or domain (companies)."),
  page,
  per_page: perPage(100, 25),
};
const listQuery = ["query", "page", "per_page"];
const entryId = plainId("Block list entry");

export const blocklistTools: ToolDef[] = [
  {
    name: "getprospect.blocklist.listContacts",
    title: "List Blocked People",
    description: "List people on the block list. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/blocklist/people",
    input: listInput,
    query: listQuery,
    list: true,
    output: anyObject,
  },
  {
    name: "getprospect.blocklist.addContacts",
    title: "Block People",
    description:
      "Block up to 1,000 people by name; every person with that name is hidden from searches in this workspace. Free.",
    kind: "write",
    method: "POST",
    path: "/v2/blocklist/people/add",
    input: {
      data: z
        .array(
          z.strictObject({
            first_name: z.string().max(200),
            last_name: z.string().max(200),
            linkedin_url: z.string().max(200).optional(),
            identifier,
          })
        )
        .min(1)
        .max(1000)
        .describe("People to block."),
    },
    output: buckets,
  },
  {
    name: "getprospect.blocklist.removeContact",
    title: "Unblock Person",
    description:
      "Remove a blocked person, including every entry with the same name.",
    kind: "destroy",
    method: "DELETE",
    path: "/v2/blocklist/people/{id}",
    input: { id: entryId },
    output: anyObject,
  },
  {
    name: "getprospect.blocklist.listCompanies",
    title: "List Blocked Companies",
    description: "List blocked company domains. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/blocklist/companies",
    input: listInput,
    query: listQuery,
    list: true,
    output: anyObject,
  },
  {
    name: "getprospect.blocklist.addCompanies",
    title: "Block Companies",
    description:
      "Block up to 1,000 company domains from searches in this workspace. Free.",
    kind: "write",
    method: "POST",
    path: "/v2/blocklist/companies/add",
    input: {
      data: z
        .array(z.strictObject({ domain: z.string().max(200), identifier }))
        .min(1)
        .max(1000)
        .describe("Domains to block."),
    },
    output: buckets,
  },
  {
    name: "getprospect.blocklist.removeCompany",
    title: "Unblock Company",
    description: "Unblock a company domain.",
    kind: "destroy",
    method: "DELETE",
    path: "/v2/blocklist/companies/{id}",
    input: { id: entryId },
    output: anyObject,
  },
];
