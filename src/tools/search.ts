import { z } from "zod";
import type { ToolDef } from "./define.js";
import {
  anyObject,
  anyValue,
  company,
  companyFilters,
  companySortBy,
  peopleFilters,
  peopleFiltersRef,
  peopleSortBy,
  perPageSearch,
  person,
  searchPage,
  sortDirection,
} from "./schemas.js";

export const searchTools: ToolDef[] = [
  {
    name: "getprospect.search.leads",
    title: "Search People",
    description:
      "Search the people database by person, job and company filters. Searching is free and shows email availability; enrich_email costs 1 email credit per new address and enrich_phone costs wallet money per new number. For your saved contacts set filters.lists.saved to any.",
    kind: "read",
    spend: ["enrich_email", "enrich_phone"],
    method: "POST",
    path: "/v2/people/search",
    input: {
      filters: peopleFilters,
      sort_by: peopleSortBy,
      sort_direction: sortDirection,
      page: searchPage,
      per_page: perPageSearch,
      enrich_email: z
        .boolean()
        .optional()
        .describe("Reveal emails. Spends credits. Default false."),
      enrich_phone: z
        .boolean()
        .optional()
        .describe("Reveal phones. Spends wallet money. Default false."),
    },
    list: true,
    output: person,
  },
  {
    name: "getprospect.search.companies",
    title: "Search Companies",
    description:
      "Search the company database by identity, attributes and keywords. Free. For saved companies set filters.lists.saved to any.",
    kind: "read",
    method: "POST",
    path: "/v2/companies/search",
    input: {
      filters: companyFilters,
      sort_by: companySortBy,
      sort_direction: sortDirection,
      page: searchPage,
      per_page: perPageSearch,
    },
    list: true,
    output: company,
  },
  {
    name: "getprospect.search.fast",
    title: "Search Suggestions",
    description:
      "Typeahead for filter values (locations, job titles, industries, keywords, technologies) and person or company lookup by name. Use it to get exact values before searching.",
    kind: "read",
    method: "POST",
    path: "/v2/search/suggest",
    input: {
      type: z
        .enum([
          "location",
          "job_title",
          "industry",
          "company_keywords",
          "person",
          "company",
          "technology",
        ])
        .describe("What to suggest."),
      query: z.string().max(100).optional().describe("Text typed so far."),
      limit: z
        .number()
        .int()
        .min(1)
        .max(25)
        .optional()
        .describe("Most suggestions (default 10)."),
      ids: z
        .array(z.string())
        .max(500)
        .optional()
        .describe("Resolve these ids to their names."),
    },
    list: true,
    output: anyObject,
  },
  {
    name: "getprospect.search.matchingTitles",
    title: "Preview Matching Job Titles",
    description:
      "Show which job titles a boolean expression matches, with estimated counts, before searching with it. Free.",
    kind: "read",
    method: "POST",
    path: "/v2/search/matching-titles",
    input: {
      boolean_search: z
        .string()
        .min(2)
        .max(20000)
        .describe("Same syntax as person_job_title.boolean_search."),
      limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .optional()
        .describe("Most titles (default 20)."),
    },
    list: true,
    output: anyObject,
  },
  {
    name: "getprospect.search.smartJobTitles",
    title: "Smart Job Titles",
    description:
      "AI-suggested variants and related job titles for the ones you give. New suggestions count against a daily allowance.",
    kind: "read",
    spends: true,
    method: "POST",
    path: "/v2/search/smart-job-titles",
    input: {
      job_titles: z
        .array(z.string())
        .min(1)
        .max(20)
        .describe("Titles to expand."),
      exclude_job_titles: z
        .array(z.string())
        .max(20)
        .optional()
        .describe("Titles to steer away from."),
      filters: peopleFiltersRef.optional(),
    },
    output: z.looseObject({ titles: z.array(z.unknown()).nullish() }),
  },
  {
    name: "getprospect.search.enums",
    title: "List Filter Vocabularies",
    description:
      "Return every accepted filter value set in one large payload. Prefer getprospect.search.enum for a single set.",
    kind: "read",
    method: "GET",
    path: "/v2/enums",
    output: anyObject,
  },
  {
    name: "getprospect.search.enum",
    title: "Get Filter Vocabulary",
    description: "Return the accepted values of one search filter.",
    kind: "read",
    method: "GET",
    path: "/v2/enums/{name}",
    input: {
      name: z
        .enum([
          "industries",
          "countries",
          "employee_ranges",
          "company_types",
          "business_types",
          "revenue_streams",
          "keywords_sources",
          "departments",
          "seniorities",
          "regions",
          "ai_industries",
        ])
        .describe("Vocabulary name."),
    },
    output: anyValue,
  },
];
