/**
 * Shared input and output schemas. Inputs use the vendor's field names and
 * limits. Output objects stay loose so a new vendor field never breaks a call.
 */

import { z } from "zod";
import { AI_INDUSTRIES, DEPARTMENTS } from "./vocabularies.js";

// ---------------------------------------------------------------------------
// Common inputs
// ---------------------------------------------------------------------------

export const objectId = (what: string): z.ZodString =>
  z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/)
    .describe(`${what} id (24 hex characters).`);

export const plainId = (what: string): z.ZodString =>
  z.string().min(1).describe(`${what} id.`);

export const idList = (what: string, max: number): z.ZodArray<z.ZodString> =>
  z.array(z.string().min(1)).min(1).max(max).describe(`${what} ids.`);

export const page = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Page number, starting at 1.");

export const perPage = (max: number, fallback: number): z.ZodType =>
  z
    .number()
    .int()
    .min(1)
    .max(max)
    .optional()
    .describe(`Rows per page (default ${String(fallback)}).`);

export const cursor = z
  .string()
  .optional()
  .describe("next_cursor from the previous page. Omit for the first page.");

export const idempotencyKey = z
  .string()
  .min(1)
  .max(255)
  .optional()
  .describe(
    "Unique value per operation (a UUID). A retry with the same key returns the first result."
  );

export const sortDirection = z
  .enum(["asc", "desc"])
  .optional()
  .describe("Sort direction.");

export const linkedinId = z
  .union([z.string(), z.number().int()])
  .optional()
  .describe("LinkedIn numeric id.");

const text = (description: string): z.ZodOptional<z.ZodString> =>
  z.string().optional().describe(description);

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------

export const personLookup = {
  id: text("GetProspect person id. Strongest identifier."),
  linkedin_id: linkedinId,
  linkedin_url: text("LinkedIn profile URL."),
  email: text("Email address of the person."),
  first_name: text("First name. Use with last_name and a company."),
  last_name: text("Last name."),
  company_domain: text("Company web domain."),
  company_name: text("Company name."),
};

export const companyLookup = {
  id: text("GetProspect company id. Strongest identifier."),
  linkedin_id: linkedinId,
  linkedin_url: text("LinkedIn company URL."),
  domain: text("Company web domain."),
  name: text("Company name."),
};

export const identifier = text(
  "Your own reference, echoed back on the result."
);

// ---------------------------------------------------------------------------
// Search filters
// ---------------------------------------------------------------------------

const strings = (max: number): z.ZodOptional<z.ZodArray<z.ZodString>> =>
  z.array(z.string()).max(max).optional();

const numbers = z.array(z.number()).max(500).optional();

const includeExclude = <T extends z.ZodType>(
  item: T,
  max: number
): {
  include: z.ZodOptional<z.ZodArray<T>>;
  exclude: z.ZodOptional<z.ZodArray<T>>;
} => ({
  include: z.array(item).max(max).optional(),
  exclude: z.array(item).max(max).optional(),
});

const range = z
  .strictObject({ min: z.number().optional(), max: z.number().optional() })
  .optional();

const headcount = z
  .array(
    z.enum([
      "1-10",
      "11-50",
      "51-200",
      "201-500",
      "501-1000",
      "1001-5000",
      "5001-10000",
      "10001+",
    ])
  )
  .min(1)
  .max(8)
  .optional()
  .describe("Company headcount bands.");

const companyType = z.enum([
  "Privately Held",
  "Public Company",
  "Non Profit",
  "Self Owned",
  "Self Employed",
  "Partnership",
  "Educational",
  "Government Agency",
  "Unknown",
]);

const businessType = z.enum(["B2B", "B2C", "Nonprofit", "Unknown"]);

const revenueStream = z.enum([
  "Professional Services",
  "Product Sales",
  "Grants / Donations",
  "Subscriptions / Recurring",
  "Project / Contract Work",
  "Event / Experience Revenue",
  "Transaction Fees",
  "Rental / Leasing",
  "Advertising",
  "Financial Services",
  "Licensing / IP",
  "Unknown",
]);

const seniority = z.enum([
  "Owner",
  "C-Suite",
  "Partner",
  "VP",
  "Head",
  "Director",
  "Manager",
  "Senior",
  "Mid-level",
  "Entry",
  "Intern",
  "Unpaid",
]);

const department = z.enum(DEPARTMENTS);
const aiIndustry = z.enum(AI_INDUSTRIES);

const keywords = z
  .strictObject({
    include: z.array(z.string().min(3).max(100)).min(1).max(20),
    exclude: z.array(z.string().min(3).max(100)).max(20).optional(),
    include_all: z.boolean().optional(),
    sources: z
      .array(
        z.enum(["specialties", "social_media_description", "website_pages"])
      )
      .min(1)
      .max(3)
      .optional(),
  })
  .optional()
  .describe("Free-text keywords about the company.");

const location = z
  .strictObject({
    include: strings(100),
    exclude: strings(100),
    headquarters_only: z.boolean().optional(),
  })
  .optional()
  .describe("City, state, region or country names.");

const country = z
  .strictObject({
    include: strings(500),
    exclude: strings(500),
    headquarters_only: z.boolean().optional(),
  })
  .optional()
  .describe("Company country.");

const technologyIds = (max: number): z.ZodType =>
  z
    .array(z.string().regex(/^[1-9][0-9]{0,9}$/))
    .max(max)
    .optional();

const technologies = z
  .strictObject({
    include: technologyIds(500),
    exclude: technologyIds(500),
    match_mode: z.enum(["ANY", "ALL"]).optional(),
  })
  .optional()
  .describe("Technology ids from getprospect.search.fast (type technology).");

const technologyCategories = z
  .strictObject({ include: technologyIds(200), exclude: technologyIds(200) })
  .optional()
  .describe("Technology category ids.");

const headcountByDepartment = z
  .array(
    z.strictObject({
      department,
      location: z.string().optional(),
      min: z.number().int().optional(),
      max: z.number().int().optional(),
    })
  )
  .min(1)
  .max(10)
  .optional()
  .describe("Headcount of a department, optionally per location.");

const sharedCompanyFilters = {
  company_keywords: keywords,
  company_headcount_range: headcount,
  company_type: z
    .strictObject(includeExclude(companyType, 9))
    .optional()
    .describe("Legal form."),
  company_business_type: z
    .strictObject(includeExclude(businessType, 4))
    .optional()
    .describe("Who the company sells to."),
  company_revenue_stream: z
    .strictObject(includeExclude(revenueStream, 12))
    .optional()
    .describe("How the company earns."),
  company_ai_industry: z
    .strictObject(includeExclude(aiIndustry, 126))
    .optional()
    .describe("AI industry names."),
  company_location: location,
  company_headcount_by_department: headcountByDepartment,
  company_technologies: technologies,
  company_technology_categories: technologyCategories,
};

const hexIds = z
  .array(z.string().regex(/^[0-9a-fA-F]{24}$/))
  .max(100)
  .optional();
const personIds = z
  .strictObject({ include: hexIds, exclude: hexIds })
  .optional();
const manyHexIds = z
  .array(z.string().regex(/^[0-9a-fA-F]{24}$/))
  .max(20000)
  .optional();
const companyIds = z
  .strictObject({ include: manyHexIds, exclude: manyHexIds })
  .optional();
const months = z
  .strictObject({
    min: z.number().int().min(0).max(600).optional(),
    max: z.number().int().min(0).max(600).optional(),
  })
  .optional();

const stringFilter = z
  .strictObject({ include: strings(500), exclude: strings(500) })
  .optional();

const numberFilter = z
  .strictObject({ include: numbers, exclude: numbers })
  .optional();

const departmentFilter = z
  .strictObject(includeExclude(department, 196))
  .optional()
  .describe("Department names.");

export const peopleFilters = z
  .strictObject({
    person: z
      .strictObject({
        id: personIds,
        name: stringFilter,
        linkedin_url: z
          .strictObject({
            include: z.array(z.string()).min(1).max(50).optional(),
          })
          .optional(),
      })
      .optional()
      .describe("Specific people by id, name or LinkedIn URL."),
    person_location: z
      .strictObject({ include: strings(100), exclude: strings(100) })
      .optional()
      .describe("Where the person is: city, state, region or country."),
    person_job_title: z
      .strictObject({
        include: strings(100),
        exclude: strings(100),
        match_mode: z.enum(["CONTAINS", "EXACT", "SMART"]).optional(),
        smart_level: z.enum(["SAME_ROLE", "SIMILAR", "RELATED"]).optional(),
        boolean_search: z.string().max(20000).optional(),
      })
      .optional()
      .describe("Job titles, as lists or a boolean expression."),
    person_seniority: z
      .strictObject(includeExclude(seniority, 12))
      .optional()
      .describe("Seniority levels."),
    person_department: departmentFilter,
    person_months_in_current_role: months.describe(
      "Months in the current role."
    ),
    person_months_in_current_company: months.describe(
      "Months at the current company."
    ),
    person_job_change: z
      .strictObject({
        timeframe_months: z.number().int().min(1).max(1000),
        change_type: z.enum(["any", "promotion", "new_company"]).optional(),
      })
      .optional()
      .describe("Recent job changes."),
    company: z
      .strictObject({
        id: companyIds,
        domain: z
          .strictObject({
            include: strings(100),
            exclude: strings(100),
            match_mode: z
              .enum(["ORGANIZATION", "PRIMARY", "LINKEDIN_WEBSITE"])
              .optional(),
          })
          .optional(),
        name: z
          .strictObject({
            include: strings(500),
            exclude: strings(500),
            match_mode: z.enum(["EXACT", "CONTAINS"]).optional(),
          })
          .optional(),
        linkedin_id: numberFilter,
        linkedin_url: stringFilter,
      })
      .optional()
      .describe("Specific employers."),
    company_industry: stringFilter.describe("Industry names."),
    company_country: country,
    company_founded: range.describe("Founding year."),
    company_headcount_custom: range.describe("Exact headcount range."),
    company_naics: numberFilter.describe("NAICS codes."),
    contact_details: z
      .strictObject({
        email: z
          .strictObject({
            status: z
              .array(z.enum(["valid", "invalid", "accept_all", "not_found"]))
              .max(4)
              .optional(),
            revealed: z.boolean().optional(),
            matched_job_only: z.boolean().optional(),
          })
          .optional(),
        phone: z
          .strictObject({
            status: z
              .array(z.enum(["found", "not_found", "unknown"]))
              .max(3)
              .optional(),
            revealed: z.boolean().optional(),
          })
          .optional(),
      })
      .optional()
      .describe("Email and phone availability."),
    lists: z
      .strictObject({
        include: strings(100),
        exclude: strings(1000),
        saved: z.enum(["any", "none", "without_list"]).optional(),
        saved_at: z
          .strictObject({
            from: z.string().optional(),
            to: z.string().optional(),
          })
          .optional(),
      })
      .optional()
      .describe("Saved people: list ids, or saved=any for all saved."),
    duplicates: z
      .strictObject({ exclude_exported: z.boolean().optional() })
      .optional()
      .describe("Skip people already exported."),
    max_person_per_company: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("Cap on people per company."),
    ...sharedCompanyFilters,
  })
  .describe(
    "People filters. They combine with AND; at least one include is required."
  );

export const companyFilters = z
  .strictObject({
    company: z
      .strictObject({
        id: companyIds,
        name: stringFilter,
        domain: stringFilter,
        linkedin_id: numberFilter,
      })
      .optional()
      .describe("Specific companies."),
    company_industry: stringFilter.describe("Industry names."),
    company_country: country,
    company_headcount_custom: range.describe("Exact headcount range."),
    company_founded: range.describe("Founding year."),
    company_naics: numberFilter.describe("NAICS codes."),
    lists: z
      .strictObject({
        saved: z.enum(["any", "none", "without_list"]).optional(),
        include: strings(100),
        exclude: strings(100),
      })
      .optional()
      .describe("Saved companies: list ids, or saved=any for all saved."),
    ...sharedCompanyFilters,
  })
  .describe(
    "Company filters. They combine with AND; at least one include is required."
  );

/**
 * The filters are large, so only the two search tools advertise their full
 * shape. Other tools advertise a plain object and validate against the same
 * schema, so a mistyped filter is still rejected before anything is spent.
 */
function sameShapeAs(full: z.ZodType, tool: string): z.ZodType {
  return z
    .record(z.string(), z.unknown())
    .superRefine((value, ctx) => {
      for (const issue of full.safeParse(value).error?.issues ?? []) {
        ctx.addIssue({
          code: "custom",
          path: issue.path,
          message: issue.message,
        });
      }
    })
    .describe(`Same shape as the filters of ${tool}.`);
}

export const peopleFiltersRef = sameShapeAs(
  peopleFilters,
  "getprospect.search.leads"
);
export const companyFiltersRef = sameShapeAs(
  companyFilters,
  "getprospect.search.companies"
);

export const peopleSortBy = z
  .enum([
    "person_first_name",
    "person_last_name",
    "person_seniority",
    "company_employee_count",
    "company_name",
    "company_industry",
    "person_country",
    "company_founded",
    "person_email_available",
    "person_job_title",
    "company_country",
    "company_type",
    "company_business_type",
    "company_revenue_stream",
    "person_saved_at",
  ])
  .optional()
  .describe("Sort column.");

export const companySortBy = z
  .enum([
    "company_name",
    "company_employee_count",
    "company_industry",
    "company_country",
    "company_founded",
    "company_saved_at",
  ])
  .optional()
  .describe("Sort column.");

export const perPageSearch = z
  .union([z.literal(25), z.literal(50), z.literal(100)])
  .optional()
  .describe("Results per page (default 25).");

export const searchPage = z
  .number()
  .int()
  .min(1)
  .max(4000)
  .optional()
  .describe("Page number (default 1).");

/** A selection given as explicit ids or as everything a search matches. */
export function selection(
  what: "people" | "companies",
  maxLimit: number
): z.ZodRawShape {
  const people = what === "people";
  return {
    ids: z
      .array(z.string())
      .min(1)
      .max(25000)
      .optional()
      .describe(`Record ids. Give ids or filters, not both.`),
    filters: (people ? peopleFiltersRef : companyFiltersRef).optional(),
    sort_by: people ? peopleSortBy : companySortBy,
    sort_direction: sortDirection,
    limit: z
      .number()
      .int()
      .min(1)
      .max(maxLimit)
      .optional()
      .describe("Most records to take from a filter selection."),
    exclude_ids: strings(25000).describe("Ids to leave out."),
    extra_ids: strings(25000).describe("Ids to add to a filter selection."),
  };
}

// ---------------------------------------------------------------------------
// Outputs
// ---------------------------------------------------------------------------

const str = z.string().nullish();
const num = z.number().nullish();
const bool = z.boolean().nullish();
const obj = z.looseObject({}).nullish();
const arr = z.array(z.unknown()).nullish();

export const anyObject = z.looseObject({});
export const anyValue = z.unknown();

export const person = z.looseObject({
  id: str,
  full_name: str,
  first_name: str,
  last_name: str,
  email: obj,
  mobile_phone: obj,
  location: obj,
  linkedin_url: str,
  primary_position: obj,
  saved: obj,
});

export const company = z.looseObject({
  id: str,
  name: str,
  website: str,
  linkedin_url: str,
  industry: str,
  employee_count: num,
  location: obj,
  saved: obj,
});

export const emailResult = z.looseObject({
  email: str,
  status: str,
  account: str,
  domain: str,
});

export const list = z.looseObject({
  id: z.string().nullish(),
  name: str,
  type: str,
  records_count: num,
});

export const job = z.looseObject({
  id: z.string().nullish(),
  type: str,
  status: str,
  total: num,
  processed: num,
  progress_percent: num,
  resource_url: str,
  result: obj,
});

export const enrichment = z.looseObject({
  id: z.string().nullish(),
  type: str,
  status: str,
  counts: obj,
  links: obj,
});

export const verification = z.looseObject({
  id: z.string().nullish(),
  name: str,
  status: str,
  counts: obj,
  progress_percent: num,
  results_available: bool,
});

export const exportStart = z.looseObject({
  id: z.string().nullish(),
  status: str,
  requested: num,
});

export const exportRow = z.looseObject({
  id: z.string().nullish(),
  status: str,
  data_file_url: str,
});

export const webhook = z.looseObject({
  id: z.string().nullish(),
  url: str,
  events: arr,
  status: str,
  secret: str,
});

export const buckets = z.looseObject({
  matched: arr,
  saved: arr,
  added: arr,
  already_blocked: arr,
  not_matched: arr,
  invalid: arr,
  failed: arr,
});

export const customField = z.looseObject({
  id: z.string().nullish(),
  entity: str,
  key: str,
  label: str,
  type: str,
  options: arr,
});

export const customValues = z.looseObject({
  record_id: z.string().nullish(),
  values: obj,
});
