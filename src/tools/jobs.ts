import { z } from "zod";
import type { ToolDef } from "./define.js";
import {
  anyObject,
  cursor,
  enrichment,
  exportRow,
  exportStart,
  identifier,
  idempotencyKey,
  job,
  objectId,
  page,
  perPage,
  plainId,
  selection,
} from "./schemas.js";

const enrichmentId = plainId("Enrichment");

const jobName = z.string().max(128).optional().describe("Job name.");

const exportCommon = {
  file_format: z
    .enum(["csv", "xlsx"])
    .optional()
    .describe("File type (default csv)."),
  name: z.string().max(64).optional().describe("Export name."),
  source: z
    .strictObject({
      type: z.enum(["search", "list"]),
      list_id: z.string().max(64).optional(),
      search_id: z.string().max(64).optional(),
    })
    .optional()
    .describe("Where the selection came from, for export history."),
  idempotency_key: idempotencyKey,
};

const columns = (values: string[]): z.ZodType =>
  z.array(z.enum(values)).min(1).optional().describe("Columns to include.");

const enrichmentItem = z.strictObject({
  identifier,
  linkedin_url: z.string().max(512).optional(),
  email: z.string().max(512).optional(),
  first_name: z.string().max(512).optional(),
  last_name: z.string().max(512).optional(),
  company_domain: z.string().max(512).optional(),
  company_name: z.string().max(512).optional(),
});

export const jobTools: ToolDef[] = [
  {
    name: "getprospect.jobs.get",
    title: "Get Job",
    description:
      "Read any asynchronous job (export, enrichment, verification, bulk action). Poll until status is done or failed. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/jobs/{id}",
    input: { id: objectId("Job") },
    output: job,
  },
  {
    name: "getprospect.exports.contacts",
    title: "Export People",
    description:
      "Start a CSV or XLSX export of people by ids or filters. Costs 1 email credit per revealed profile the workspace does not own. Poll getprospect.exports.get.",
    kind: "create",
    spends: true,
    method: "POST",
    path: "/v2/people/export",
    input: {
      ...selection("people", 1000000),
      ...exportCommon,
      scope: z
        .enum(["all", "with_email"])
        .optional()
        .describe("Which people to export."),
      pins: z
        .array(
          z.strictObject({
            person_id: z.string(),
            position_id: z.string().optional(),
            position_index: z.number().min(0).optional(),
          })
        )
        .max(25000)
        .optional()
        .describe("Which position to export for given people."),
      columns: columns([
        "first_name",
        "last_name",
        "name",
        "linkedin_url",
        "email",
        "email_domain_status",
        "mobile_phone",
        "job_title",
        "normalized_job_title",
        "departments",
        "seniority",
        "person_country",
        "person_country_code",
        "person_state",
        "person_city",
        "person_time_zone",
        "person_time_zone_offset",
        "person_id",
        "in_lists",
        "saved_at",
        "company_name",
        "company_industry",
        "company_domain",
        "employee_range",
        "employee_count",
        "company_linkedin_url",
        "company_type",
        "company_country",
        "company_country_code",
        "company_state",
        "company_city",
        "company_raw_address",
        "company_keywords",
        "company_description",
        "company_founded",
        "company_logo_url",
        "company_email_domain",
        "company_email_provider",
        "company_id",
        "company_in_lists",
        "company_saved_at",
        "company_ai_industries",
        "other_positions",
      ]),
    },
    output: exportStart,
  },
  {
    name: "getprospect.exports.companies",
    title: "Export Companies",
    description:
      "Start a CSV or XLSX export of companies by ids or filters. Free. Poll getprospect.exports.get.",
    kind: "create",
    method: "POST",
    path: "/v2/companies/export",
    input: {
      ...selection("companies", 1000000),
      ...exportCommon,
      columns: columns([
        "name",
        "domain",
        "website",
        "linkedin_url",
        "industry",
        "employee_count",
        "employee_range",
        "type",
        "business_type",
        "revenue_stream",
        "founded",
        "keywords",
        "naics_codes",
        "country",
        "state",
        "city",
        "raw_address",
        "description",
        "logo_url",
        "email_domain",
        "email_provider",
        "id",
        "saved_at",
        "in_lists",
        "ai_industries",
      ]),
    },
    output: exportStart,
  },
  {
    name: "getprospect.exports.get",
    title: "Get Export",
    description:
      "Read one export; data_file_url is the file once status is done. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/exports/{id}",
    input: { id: objectId("Export") },
    output: exportRow,
  },
  {
    name: "getprospect.enrichments.createContacts",
    title: "Create People Enrichment",
    description:
      "Start a job enriching up to 10,000 people. Spends email credits (and wallet money with enrich_phone) as it runs. Read it with getprospect.enrichments.get.",
    kind: "create",
    spends: true,
    method: "POST",
    path: "/v2/people/enrichments",
    input: {
      name: jobName,
      data: z
        .array(enrichmentItem)
        .min(1)
        .max(10000)
        .describe("People to match."),
      enrich_email: z
        .boolean()
        .optional()
        .describe("Reveal emails (default true). Spends email credits."),
      enrich_phone: z
        .boolean()
        .optional()
        .describe("Add mobile numbers (default false). Spends wallet money."),
      idempotency_key: idempotencyKey,
    },
    output: enrichment,
  },
  {
    name: "getprospect.enrichments.createCompanies",
    title: "Create Company Enrichment",
    description:
      "Start a job matching up to 10,000 companies. Free. Read it with getprospect.enrichments.get.",
    kind: "create",
    method: "POST",
    path: "/v2/companies/enrichments",
    input: {
      name: jobName,
      data: z
        .array(
          z.strictObject({
            identifier,
            linkedin_url: z.string().max(512).optional(),
            domain: z.string().max(512).optional(),
            name: z.string().max(512).optional(),
          })
        )
        .min(1)
        .max(10000)
        .describe("Companies to match."),
      idempotency_key: idempotencyKey,
    },
    output: enrichment,
  },
  {
    name: "getprospect.enrichments.list",
    title: "List Enrichments",
    description: "List enrichment jobs, newest first. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/enrichments",
    input: {
      page,
      per_page: perPage(100, 25),
      status: z
        .enum([
          "queued",
          "sampling",
          "matching",
          "awaiting_confirmation",
          "enriching",
          "finding",
          "assembling",
          "completed",
          "failed",
          "cancelled",
        ])
        .optional()
        .describe("Only jobs in this status."),
      source: z
        .enum(["api", "file"])
        .optional()
        .describe("Created through the API or an uploaded file."),
    },
    query: ["page", "per_page", "status", "source"],
    list: true,
    output: enrichment,
  },
  {
    name: "getprospect.enrichments.get",
    title: "Get Enrichment",
    description: "Read one enrichment's status, progress and credits. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/enrichments/{id}",
    input: { id: enrichmentId },
    output: enrichment,
  },
  {
    name: "getprospect.enrichments.cancel",
    title: "Cancel Enrichment",
    description:
      "Cancel an unfinished enrichment. Credits already spent stay spent.",
    kind: "destroy",
    method: "POST",
    path: "/v2/enrichments/{id}/cancel",
    input: { id: enrichmentId },
    output: enrichment,
  },
  {
    name: "getprospect.enrichments.results",
    title: "Enrichment Results",
    description:
      "Read the rows of a completed API enrichment, one cursor page at a time. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/enrichments/{id}/results",
    input: {
      id: enrichmentId,
      cursor,
      limit: perPage(500, 100),
      status: z
        .enum(["matched", "not_matched", "invalid", "failed", "not_processed"])
        .optional()
        .describe("Only rows with this result."),
    },
    query: ["cursor", "limit", "status"],
    list: true,
    output: anyObject,
  },
];
