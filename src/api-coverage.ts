/**
 * Coverage manifest: one row per operation of the GetProspect API v2.
 *
 * Source: https://getprospect.com/api-docs/openapi.json
 * Spec version: 2.0. Fetched: 2026-12-26.
 *
 * Test-only; not bundled. Each row holds sample tool arguments and, written out
 * by hand, the query and body the API should receive for them.
 */

export interface CoverageRow {
  /** "METHOD /path" as in the vendor spec. */
  op: string;
  /** Tool name without the "getprospect." prefix, or null when excluded. */
  tool: string | null;
  excluded?: string;
  /** Required tool inputs, matching what the API requires. */
  required: string[];
  args: Record<string, unknown>;
  query?: Record<string, string | string[]> | undefined;
  body?: unknown;
}

function row(
  op: string,
  tool: string,
  required: string,
  args: Record<string, unknown> = {},
  sends: { query?: CoverageRow["query"]; body?: unknown } = {}
): CoverageRow {
  return {
    op,
    tool,
    required: required ? required.split(" ") : [],
    args,
    ...sends,
  };
}

const ID = "66b0c1d2e3f4a5b6c7d8e9f0";
const byId = { id: ID };
const email = "jane.doe@example.com";
const people = { person_job_title: { include: ["CTO"] } };
const companies = { company_industry: { include: ["Software"] } };
const person = { first_name: "Jane", last_name: "Doe" };

export const COVERAGE: CoverageRow[] = [
  // Account
  row("GET /v2/me", "validate", ""),
  row("GET /v2/credits", "account.credits", ""),
  row("GET /v2/billing/subscription", "account.subscription", ""),
  row(
    "GET /v2/usage/summary",
    "account.usageSummary",
    "from to group_by",
    { from: "2026-12-01", to: "2026-12-26", group_by: "day" },
    { query: { from: "2026-12-01", to: "2026-12-26", group_by: "day" } }
  ),
  row("GET /v2/rate-limits", "account.rateLimits", ""),
  row(
    "GET /v2/api-logs",
    "account.apiLogs",
    "",
    { per_page: 10, before: "cur" },
    { query: { per_page: "10", before: "cur" } }
  ),
  row(
    "GET /v2/notifications",
    "notifications.list",
    "",
    { read: false, page: 2 },
    { query: { read: "false", page: "2" } }
  ),
  row(
    "POST /v2/notifications/mark-read",
    "notifications.markRead",
    "",
    { ids: [ID] },
    { body: { ids: [ID] } }
  ),

  // Email
  row(
    "POST /v2/email/find",
    "email.find",
    "",
    { full_name: "Jane Doe", domain: "example.com" },
    { body: { data: { full_name: "Jane Doe", domain: "example.com" } } }
  ),
  row(
    "POST /v2/email/verify",
    "email.verify",
    "email",
    { email },
    { body: { data: { email } } }
  ),
  row(
    "GET /v2/email-finder",
    "email.find_get",
    "",
    { ...person, company: "Acme" },
    { query: { ...person, company: "Acme" } }
  ),
  row(
    "GET /v2/email-verifier",
    "email.verify_get",
    "email",
    { email },
    { query: { email } }
  ),

  // Bulk and past verifications
  row(
    "GET /v2/email-verifications",
    "verifications.list",
    "",
    { query: "q3", owner: "me" },
    { query: { query: "q3", owner: "me" } }
  ),
  row(
    "POST /v2/email-verifications",
    "verifications.create",
    "",
    { emails: [email], name: "Q3" },
    { body: { data: { emails: [email], name: "Q3" } } }
  ),
  row("GET /v2/email-verifications/{id}", "verifications.get", "id", byId),
  row(
    "POST /v2/email-verifications/{id}/cancel",
    "verifications.cancel",
    "id",
    byId
  ),
  row(
    "GET /v2/email-verifications/{id}/results",
    "verifications.results",
    "id",
    { id: ID, status: "valid", limit: 50 },
    { query: { status: "valid", limit: "50" } }
  ),
  row(
    "POST /v2/email-verifications/{id}/start",
    "verifications.start",
    "id",
    byId
  ),
  row(
    "GET /v2/email-verifications/history",
    "verifications.history",
    "",
    { per_page: 50 },
    { query: { per_page: "50" } }
  ),
  row(
    "POST /v2/email-verifications/inspect",
    "verifications.inspect",
    "file_key",
    { file_key: "uploads/a.csv" },
    { body: { data: { file_key: "uploads/a.csv" } } }
  ),

  // Search and vocabularies
  row(
    "POST /v2/people/search",
    "search.leads",
    "filters",
    { filters: people, per_page: 50 },
    { body: { filters: people, per_page: 50 } }
  ),
  row(
    "POST /v2/companies/search",
    "search.companies",
    "filters",
    { filters: companies },
    { body: { filters: companies } }
  ),
  row(
    "POST /v2/search/suggest",
    "search.fast",
    "type",
    { type: "location", query: "ber" },
    { body: { type: "location", query: "ber" } }
  ),
  row(
    "POST /v2/search/matching-titles",
    "search.matchingTitles",
    "boolean_search",
    { boolean_search: "CTO OR CIO" },
    { body: { boolean_search: "CTO OR CIO" } }
  ),
  row(
    "POST /v2/search/smart-job-titles",
    "search.smartJobTitles",
    "job_titles",
    { job_titles: ["CTO"] },
    { body: { job_titles: ["CTO"] } }
  ),
  row("GET /v2/enums", "search.enums", ""),
  row("GET /v2/enums/{name}", "search.enum", "name", { name: "industries" }),

  // People
  row("GET /v2/people/{id}", "contacts.get", "id", byId),
  row(
    "POST /v2/people/enrich",
    "email.lookup",
    "",
    { linkedin_url: "https://linkedin.com/in/jane", enrich_email: false },
    {
      body: {
        data: { linkedin_url: "https://linkedin.com/in/jane" },
        enrich_email: false,
      },
    }
  ),
  row(
    "POST /v2/people/bulk-enrich",
    "contacts.bulkEnrich",
    "data",
    { data: [{ email }] },
    { body: { data: [{ email }] } }
  ),
  row(
    "POST /v2/phone/find",
    "phone.find",
    "",
    { id: ID },
    { body: { data: { id: ID } } }
  ),
  row(
    "POST /v2/people/count",
    "contacts.count",
    "filters",
    { filters: people, group_by: ["country"] },
    { body: { filters: people, group_by: ["country"] } }
  ),
  row(
    "POST /v2/people/calculate-credits",
    "contacts.previewCredits",
    "",
    { data: [ID] },
    { body: { data: [ID] } }
  ),
  row(
    "POST /v2/people/save",
    "contacts.create",
    "data list_ids",
    { data: [ID], list_ids: ["l1"] },
    { body: { data: [ID], list_ids: ["l1"] } }
  ),
  row(
    "POST /v2/people/save-search",
    "contacts.saveSearch",
    "filters",
    { filters: people, limit: 10 },
    { body: { filters: people, limit: 10 } }
  ),
  row(
    "POST /v2/people/enrich-search",
    "contacts.enrichSearch",
    "filters",
    { filters: people, limit: 10 },
    { body: { filters: people, limit: 10 } }
  ),
  row(
    "PATCH /v2/people/{id}/edits",
    "contacts.update",
    "id",
    { id: ID, phone: null },
    { body: { phone: null } }
  ),
  row(
    "POST /v2/trash/people",
    "contacts.delete",
    "",
    { ids: [ID] },
    { body: { ids: [ID] } }
  ),

  // Companies
  row("GET /v2/companies/{id}", "companies.get", "id", byId),
  row(
    "POST /v2/companies/enrich",
    "companies.enrich",
    "",
    { domain: "example.com" },
    { body: { data: { domain: "example.com" } } }
  ),
  row(
    "POST /v2/companies/bulk-enrich",
    "companies.bulkEnrich",
    "data",
    { data: [{ domain: "example.com" }] },
    { body: { data: [{ domain: "example.com" }] } }
  ),
  row(
    "POST /v2/companies/save",
    "companies.create",
    "data",
    { data: [{ domain: "example.com" }] },
    { body: { data: [{ domain: "example.com" }] } }
  ),
  row(
    "PATCH /v2/companies/{id}/edits",
    "companies.update",
    "id",
    { id: ID, name: "Acme" },
    { body: { name: "Acme" } }
  ),
  row(
    "POST /v2/trash/companies",
    "companies.delete",
    "",
    { filters: companies, limit: 5 },
    { body: { filters: companies, limit: 5 } }
  ),

  // Lists
  row(
    "GET /v2/lists",
    "lists.list",
    "",
    { type: "people", include_saved_views: true },
    { query: { type: "people", include_saved_views: "true" } }
  ),
  row("GET /v2/lists/{id}", "lists.get", "id", byId),
  row(
    "POST /v2/lists",
    "lists.create",
    "name type",
    { name: "Q3", type: "people" },
    { body: { name: "Q3", type: "people" } }
  ),
  row(
    "PATCH /v2/lists/{id}",
    "lists.update",
    "id name",
    { id: ID, name: "Q4" },
    { body: { name: "Q4" } }
  ),
  row(
    "DELETE /v2/lists/{id}",
    "lists.delete",
    "id",
    { id: ID, with_records: true },
    { query: { with_records: "true" } }
  ),
  row(
    "POST /v2/people/lists/add",
    "lists.addContacts",
    "list_id ids",
    { list_id: "l1", ids: [ID] },
    { body: { list_id: "l1", ids: [ID] } }
  ),
  row(
    "POST /v2/people/lists/remove",
    "lists.removeContacts",
    "list_id ids",
    { list_id: "l1", ids: [ID] },
    { body: { list_id: "l1", ids: [ID] } }
  ),
  row(
    "POST /v2/people/lists/set",
    "lists.setContacts",
    "list_ids",
    { ids: [ID], list_ids: ["l1"] },
    { body: { ids: [ID], list_ids: ["l1"] } }
  ),
  row(
    "POST /v2/companies/lists/remove",
    "lists.removeCompanies",
    "list_id ids",
    { list_id: "l1", ids: [ID] },
    { body: { list_id: "l1", ids: [ID] } }
  ),
  row(
    "POST /v2/companies/lists/set",
    "lists.setCompanies",
    "list_ids",
    { ids: [ID], list_ids: ["l1"] },
    { body: { ids: [ID], list_ids: ["l1"] } }
  ),

  // Jobs, exports, enrichments
  row("GET /v2/jobs/{id}", "jobs.get", "id", byId),
  row(
    "POST /v2/people/export",
    "exports.contacts",
    "",
    { ids: [ID], columns: ["email"] },
    { body: { ids: [ID], columns: ["email"] } }
  ),
  row(
    "POST /v2/companies/export",
    "exports.companies",
    "",
    { ids: [ID], file_format: "xlsx" },
    { body: { ids: [ID], file_format: "xlsx" } }
  ),
  row("GET /v2/exports/{id}", "exports.get", "id", byId),
  row(
    "POST /v2/people/enrichments",
    "enrichments.createContacts",
    "data",
    { data: [{ email }] },
    { body: { data: [{ email }] } }
  ),
  row(
    "POST /v2/companies/enrichments",
    "enrichments.createCompanies",
    "data",
    { data: [{ domain: "example.com" }] },
    { body: { data: [{ domain: "example.com" }] } }
  ),
  row(
    "GET /v2/enrichments",
    "enrichments.list",
    "",
    { status: "completed", source: "api" },
    { query: { status: "completed", source: "api" } }
  ),
  row("GET /v2/enrichments/{id}", "enrichments.get", "id", byId),
  row("POST /v2/enrichments/{id}/cancel", "enrichments.cancel", "id", byId),
  row(
    "GET /v2/enrichments/{id}/results",
    "enrichments.results",
    "id",
    { id: ID, cursor: "c1", status: "matched" },
    { query: { cursor: "c1", status: "matched" } }
  ),

  // Trash
  row(
    "GET /v2/trash",
    "trash.list",
    "kind",
    { kind: "person", search: "Ja" },
    { query: { kind: "person", search: "Ja" } }
  ),
  row(
    "POST /v2/trash/restore",
    "trash.restore",
    "kind",
    { kind: "list", ids: [ID] },
    { body: { kind: "list", ids: [ID] } }
  ),

  // Webhooks
  row(
    "GET /v2/webhooks",
    "webhooks.list",
    "",
    { per_page: 25, status: "active" },
    { query: { per_page: "25", status: "active" } }
  ),
  row(
    "POST /v2/webhooks",
    "webhooks.create",
    "url events",
    { url: "https://example.com/hook", events: ["job.finished"] },
    { body: { url: "https://example.com/hook", events: ["job.finished"] } }
  ),
  row("GET /v2/webhooks/{id}", "webhooks.get", "id", byId),
  row(
    "PATCH /v2/webhooks/{id}",
    "webhooks.update",
    "id",
    { id: ID, status: "paused" },
    { body: { status: "paused" } }
  ),
  row("DELETE /v2/webhooks/{id}", "webhooks.delete", "id", byId),
  row(
    "GET /v2/webhooks/{id}/deliveries",
    "webhooks.deliveries",
    "id",
    { id: ID, status: "failed" },
    { query: { status: "failed" } }
  ),
  row(
    "POST /v2/webhooks/{id}/rotate-secret",
    "webhooks.rotateSecret",
    "id",
    byId
  ),
  row("POST /v2/webhooks/{id}/test", "webhooks.test", "id", byId),

  // Block list
  row(
    "GET /v2/blocklist/people",
    "blocklist.listContacts",
    "",
    { query: "doe" },
    { query: { query: "doe" } }
  ),
  row(
    "POST /v2/blocklist/people/add",
    "blocklist.addContacts",
    "data",
    { data: [person] },
    { body: { data: [person] } }
  ),
  row(
    "DELETE /v2/blocklist/people/{id}",
    "blocklist.removeContact",
    "id",
    byId
  ),
  row("GET /v2/blocklist/companies", "blocklist.listCompanies", ""),
  row(
    "POST /v2/blocklist/companies/add",
    "blocklist.addCompanies",
    "data",
    { data: [{ domain: "example.com" }] },
    { body: { data: [{ domain: "example.com" }] } }
  ),
  row(
    "DELETE /v2/blocklist/companies/{id}",
    "blocklist.removeCompany",
    "id",
    byId
  ),

  // Custom fields
  row(
    "GET /v2/custom-fields",
    "properties.list",
    "",
    { entity: "person" },
    { query: { entity: "person" } }
  ),
  row(
    "POST /v2/custom-fields",
    "properties.create",
    "entity label type",
    { entity: "person", label: "Tier", type: "text" },
    { body: { entity: "person", label: "Tier", type: "text" } }
  ),
  row(
    "PATCH /v2/custom-fields/{id}",
    "properties.update",
    "id",
    { id: ID, label: "Level" },
    { body: { label: "Level" } }
  ),
  row("DELETE /v2/custom-fields/{id}", "properties.delete", "id", byId),
  row(
    "GET /v2/custom-field-values",
    "properties.values",
    "entity record_id",
    { entity: "person", record_id: ["a", "b"] },
    { query: { entity: "person", record_id: ["a", "b"] } }
  ),
  row(
    "PUT /v2/custom-field-values",
    "properties.setValues",
    "entity record_id values",
    { entity: "person", record_id: ID, values: { tier: null } },
    { body: { entity: "person", record_id: ID, values: { tier: null } } }
  ),

  {
    op: "GET /v2/events",
    tool: null,
    excluded:
      "Server-sent event stream that stays open; a tool call returns once. Use webhooks.",
    required: [],
    args: {},
  },
];
