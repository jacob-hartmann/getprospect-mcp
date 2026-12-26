import { z } from "zod";
import type { ToolDef } from "./define.js";
import {
  anyObject,
  buckets,
  identifier,
  idempotencyKey,
  job,
  objectId,
  peopleFiltersRef,
  peopleSortBy,
  person,
  personLookup,
  plainId,
  selection,
  sortDirection,
} from "./schemas.js";

const enrichFlags = {
  enrich_email: z
    .boolean()
    .optional()
    .describe("Reveal emails (default true). Spends email credits."),
  enrich_phone: z
    .boolean()
    .optional()
    .describe("Also look up phones (default false). Spends wallet money."),
};

const listIds = z.array(z.string().min(1)).max(20).describe("People list ids.");

const filterRun = {
  filters: peopleFiltersRef,
  sort_by: peopleSortBy,
  sort_direction: sortDirection,
  exclude_ids: z
    .array(z.string())
    .max(100000)
    .optional()
    .describe("Person ids to leave out."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100000)
    .optional()
    .describe("Most people to take."),
};

const saveItem = z.strictObject({
  identifier,
  id: z.string().min(1).optional(),
  linkedin_url: z.string().min(1).optional(),
  primary_position_id: z.string().optional(),
  primary_position_index: z.number().int().min(0).optional(),
  primary_company_id: z.string().optional(),
});

const nullableText = (what: string, max?: number): z.ZodType =>
  (max ? z.string().max(max) : z.string())
    .nullable()
    .optional()
    .describe(`${what}. null or "" restores GetProspect's value.`);

export const contactTools: ToolDef[] = [
  {
    name: "getprospect.contacts.get",
    title: "Get Person",
    description:
      "Read one person by id with any email or phone the workspace already owns. Reveals and charges nothing.",
    kind: "read",
    method: "GET",
    path: "/v2/people/{id}",
    input: { id: objectId("Person") },
    output: person,
  },
  {
    name: "getprospect.email.lookup",
    title: "Enrich Person",
    description:
      "Get a person's full profile by id, LinkedIn, email, or name and company. Reveals the email by default (1 email credit if newly revealed); enrich_phone costs wallet money. An email with status searching is free: retry after retry_after seconds.",
    kind: "write",
    spends: true,
    method: "POST",
    path: "/v2/people/enrich",
    input: { ...personLookup, ...enrichFlags },
    data: Object.keys(personLookup),
    output: person,
    slow: true,
  },
  {
    name: "getprospect.contacts.bulkEnrich",
    title: "Bulk Enrich People",
    description:
      "Enrich up to 50 people in one request. Emails are revealed by default (1 email credit each); enrich_phone costs wallet money.",
    kind: "write",
    spends: true,
    method: "POST",
    path: "/v2/people/bulk-enrich",
    input: {
      data: z
        .array(z.strictObject({ identifier, ...personLookup }))
        .min(1)
        .max(50)
        .describe("People to look up."),
      ...enrichFlags,
    },
    output: buckets,
    slow: true,
  },
  {
    name: "getprospect.phone.find",
    title: "Find Phone",
    description:
      "Find a person's mobile number. Costs wallet money only when a new number is found, and can take over a minute.",
    kind: "write",
    spends: true,
    method: "POST",
    path: "/v2/phone/find",
    input: personLookup,
    data: Object.keys(personLookup),
    output: z.looseObject({
      status: z.string().nullish(),
      number: z.unknown(),
    }),
    slow: true,
  },
  {
    name: "getprospect.contacts.count",
    title: "Count People",
    description:
      "Count the people a filter set matches, optionally broken down by country, department or seniority. Free.",
    kind: "read",
    method: "POST",
    path: "/v2/people/count",
    input: {
      filters: peopleFiltersRef,
      group_by: z
        .array(z.enum(["country", "department", "seniority"]))
        .max(3)
        .optional()
        .describe("Breakdowns to add."),
      pivot: z
        .boolean()
        .optional()
        .describe("One row per combination of group_by."),
      country_limit: z
        .number()
        .int()
        .min(1)
        .max(250)
        .optional()
        .describe("Most countries (default 50)."),
    },
    output: z.looseObject({ total: z.number().nullish() }),
  },
  {
    name: "getprospect.contacts.previewCredits",
    title: "Preview Save Credits",
    description:
      "Report how many email credits saving people would cost, for explicit items or a whole search. Free; give filters or data, not both.",
    kind: "read",
    method: "POST",
    path: "/v2/people/calculate-credits",
    input: {
      data: z
        .array(z.union([z.string(), saveItem]))
        .min(1)
        .max(25000)
        .optional()
        .describe("Person ids or save items."),
      ...filterRun,
      exclude_ids: z
        .array(z.string())
        .max(25000)
        .optional()
        .describe("Person ids to leave out."),
      filters: peopleFiltersRef.optional(),
      limit: z
        .number()
        .int()
        .min(1)
        .max(1000000)
        .optional()
        .describe("Most people to count."),
      list_ids: listIds.optional(),
      allow_estimate: z
        .boolean()
        .optional()
        .describe("Allow a sampled estimate for large searches."),
    },
    output: z.looseObject({
      credits_needed: z.number().nullish(),
      credits_available: z.number().nullish(),
      enough_credits: z.boolean().nullish(),
    }),
  },
  {
    name: "getprospect.contacts.create",
    title: "Save People",
    description:
      "Save up to 500 people, by id or LinkedIn URL, into people lists. Costs 1 email credit per person whose email the workspace does not own; preview with getprospect.contacts.previewCredits.",
    kind: "write",
    spends: true,
    method: "POST",
    path: "/v2/people/save",
    input: {
      data: z
        .array(z.union([z.string(), saveItem]))
        .min(1)
        .max(500)
        .describe("Person ids or items; at most 50 linkedin_url items."),
      list_ids: listIds.min(1),
    },
    output: buckets,
    slow: true,
  },
  {
    name: "getprospect.contacts.saveSearch",
    title: "Save a Whole Search",
    description:
      "Save everyone a filter set matches. Spends 1 email credit per new email and search rate-limit units. Returns a job: poll getprospect.jobs.get.",
    kind: "write",
    spends: true,
    method: "POST",
    path: "/v2/people/save-search",
    input: {
      ...filterRun,
      list_ids: listIds.optional(),
      search_id: objectId("Saved search").optional(),
    },
    output: job,
  },
  {
    name: "getprospect.contacts.enrichSearch",
    title: "Find Phones for a Search",
    description:
      "Look up mobile numbers for everyone a filter set matches. Costs wallet money per number found and can be large: set limit. Returns a job: poll getprospect.jobs.get.",
    kind: "create",
    spends: true,
    method: "POST",
    path: "/v2/people/enrich-search",
    input: filterRun,
    output: job,
  },
  {
    name: "getprospect.contacts.update",
    title: "Edit Saved Person",
    description:
      "Set or clear your workspace's own name, email and phone for a saved person. Free. Other values go in custom fields.",
    kind: "destroy",
    method: "PATCH",
    path: "/v2/people/{id}/edits",
    input: {
      id: plainId("Person"),
      first_name: nullableText("First name", 100),
      last_name: nullableText("Last name", 100),
      email: nullableText("Email"),
      phone: nullableText("Phone"),
    },
    output: anyObject,
  },
  {
    name: "getprospect.contacts.delete",
    title: "Move People to Trash",
    description:
      "Move saved people to Trash, restorable for 90 days with getprospect.trash.restore. Select by ids or filters; large selections return a running job.",
    kind: "destroy",
    method: "POST",
    path: "/v2/trash/people",
    input: {
      ...selection("people", 25000),
      idempotency_key: idempotencyKey,
    },
    output: job,
  },
];
