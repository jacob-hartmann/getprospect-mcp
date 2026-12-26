import { z } from "zod";
import type { ToolDef } from "./define.js";
import { emailResult } from "./schemas.js";

const findInput = {
  full_name: z
    .string()
    .optional()
    .describe("Full name. Give this or first_name and last_name."),
  first_name: z.string().optional().describe("First name."),
  last_name: z.string().optional().describe("Last name."),
  domain: z
    .string()
    .optional()
    .describe("Company domain. Gives the best results."),
  company: z
    .string()
    .optional()
    .describe("Company name, used when domain is unknown."),
};

const verifyInput = {
  email: z.string().min(1).describe("Email address to verify."),
};

const FIND_COST =
  "Costs 1 email credit per address served that the workspace does not already own.";
const VERIFY_COST =
  "Costs wallet money per valid, invalid or accept_all verdict, once per address per workspace.";

export const emailTools: ToolDef[] = [
  {
    name: "getprospect.email.find",
    title: "Find Email",
    description: `Find a person's verified business email from their name and company. ${FIND_COST}`,
    kind: "write",
    spends: true,
    method: "POST",
    path: "/v2/email/find",
    input: findInput,
    data: Object.keys(findInput),
    output: emailResult,
    slow: true,
  },
  {
    name: "getprospect.email.verify",
    title: "Verify Email",
    description: `Check whether an email address is deliverable. ${VERIFY_COST}`,
    kind: "write",
    spends: true,
    method: "POST",
    path: "/v2/email/verify",
    input: verifyInput,
    data: ["email"],
    output: emailResult,
    slow: true,
  },
  {
    name: "getprospect.email.find_get",
    title: "Find Email (GET)",
    description: `GET twin of getprospect.email.find with the same result; prefer that tool. ${FIND_COST}`,
    kind: "write",
    spends: true,
    method: "GET",
    path: "/v2/email-finder",
    input: findInput,
    query: Object.keys(findInput),
    output: emailResult,
    slow: true,
  },
  {
    name: "getprospect.email.verify_get",
    title: "Verify Email (GET)",
    description: `GET twin of getprospect.email.verify with the same result; prefer that tool. ${VERIFY_COST}`,
    kind: "write",
    spends: true,
    method: "GET",
    path: "/v2/email-verifier",
    input: verifyInput,
    query: ["email"],
    output: emailResult,
    slow: true,
  },
];
