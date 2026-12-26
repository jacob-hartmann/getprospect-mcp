import { z } from "zod";
import type { ToolDef } from "./define.js";
import {
  anyObject,
  buckets,
  company,
  companyLookup,
  identifier,
  idempotencyKey,
  job,
  objectId,
  selection,
} from "./schemas.js";

const saveItem = z.strictObject({
  identifier,
  id: z.string().optional(),
  linkedin_id: companyLookup.linkedin_id,
  linkedin_url: z.string().optional(),
  domain: z.string().optional(),
});

export const companyTools: ToolDef[] = [
  {
    name: "getprospect.companies.get",
    title: "Get Company",
    description:
      "Read one company by id with your workspace's saved details. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/companies/{id}",
    input: { id: objectId("Company") },
    output: company,
  },
  {
    name: "getprospect.companies.enrich",
    title: "Enrich Company",
    description:
      "Get a company's full profile by id, LinkedIn, domain or name. Free; data is null when nothing matches.",
    kind: "read",
    method: "POST",
    path: "/v2/companies/enrich",
    input: companyLookup,
    data: Object.keys(companyLookup),
    output: company,
  },
  {
    name: "getprospect.companies.bulkEnrich",
    title: "Bulk Enrich Companies",
    description:
      "Enrich up to 50 companies in one request. Free; uses one enrich rate-limit unit per item.",
    kind: "read",
    method: "POST",
    path: "/v2/companies/bulk-enrich",
    input: {
      data: z
        .array(z.strictObject({ identifier, ...companyLookup }))
        .min(1)
        .max(50)
        .describe("Companies to look up."),
    },
    output: buckets,
  },
  {
    name: "getprospect.companies.create",
    title: "Save Companies",
    description:
      "Save up to 500 companies into the workspace and optional company lists. Free.",
    kind: "write",
    method: "POST",
    path: "/v2/companies/save",
    input: {
      data: z
        .array(z.union([z.string(), saveItem]))
        .min(1)
        .max(500)
        .describe("Company ids or items; at most 50 items without an id."),
      list_ids: z
        .array(z.string())
        .max(20)
        .optional()
        .describe("Company list ids."),
    },
    output: buckets,
  },
  {
    name: "getprospect.companies.update",
    title: "Edit Saved Company",
    description:
      "Set or clear your workspace's own name for a saved company. Free.",
    kind: "destroy",
    method: "PATCH",
    path: "/v2/companies/{id}/edits",
    input: {
      id: objectId("Company"),
      name: z
        .string()
        .max(200)
        .nullable()
        .optional()
        .describe(`Company name. null or "" restores GetProspect's value.`),
    },
    output: anyObject,
  },
  {
    name: "getprospect.companies.delete",
    title: "Move Companies to Trash",
    description:
      "Move saved companies to Trash, restorable for 90 days with getprospect.trash.restore. Select by ids or filters; large selections return a running job.",
    kind: "destroy",
    method: "POST",
    path: "/v2/trash/companies",
    input: {
      ...selection("companies", 25000),
      idempotency_key: idempotencyKey,
    },
    output: job,
  },
];
