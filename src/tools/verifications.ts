import { z } from "zod";
import type { ToolDef } from "./define.js";
import {
  anyObject,
  cursor,
  idempotencyKey,
  page,
  perPage,
  plainId,
  verification,
} from "./schemas.js";

const id = plainId("Verification job");

export const verificationTools: ToolDef[] = [
  {
    name: "getprospect.verifications.list",
    title: "List Bulk Verifications",
    description: "List bulk email verification jobs, newest first. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/email-verifications",
    input: {
      page,
      per_page: perPage(100, 25),
      query: z
        .string()
        .max(256)
        .optional()
        .describe("Substring of the job name."),
      owner: z
        .string()
        .max(64)
        .optional()
        .describe("me, anyone (default) or a user id."),
    },
    query: ["page", "per_page", "query", "owner"],
    list: true,
    output: verification,
  },
  {
    name: "getprospect.verifications.create",
    title: "Create Bulk Verification",
    description:
      "Start a bulk verification of up to 10,000 addresses. Costs wallet money per unique valid-syntax address when the job starts; unknown results are refunded. Poll getprospect.verifications.get.",
    kind: "create",
    spends: true,
    method: "POST",
    path: "/v2/email-verifications",
    input: {
      emails: z
        .array(z.string())
        .min(1)
        .max(10000)
        .optional()
        .describe("Addresses to verify. Give emails or file_key."),
      file_key: z
        .string()
        .max(512)
        .optional()
        .describe("Key of a file already uploaded in the GetProspect app."),
      name: z.string().max(128).optional().describe("Job name."),
      email_column: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("Zero-based email column of the file."),
      source: z
        .enum(["file", "paste"])
        .optional()
        .describe("Where it came from."),
      idempotency_key: idempotencyKey,
    },
    data: ["emails", "file_key", "name", "email_column", "source"],
    output: verification,
  },
  {
    name: "getprospect.verifications.get",
    title: "Get Bulk Verification",
    description: "Read one bulk verification job and its progress. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/email-verifications/{id}",
    input: { id },
    output: verification,
  },
  {
    name: "getprospect.verifications.cancel",
    title: "Cancel Bulk Verification",
    description:
      "Cancel an unfinished bulk verification and refund its unverified rows. Free.",
    kind: "destroy",
    method: "POST",
    path: "/v2/email-verifications/{id}/cancel",
    input: { id },
    output: verification,
  },
  {
    name: "getprospect.verifications.results",
    title: "Bulk Verification Results",
    description:
      "Read per-address results of a completed verification, one cursor page at a time. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/email-verifications/{id}/results",
    input: {
      id,
      cursor,
      limit: perPage(500, 100),
      status: z
        .enum(["valid", "invalid", "accept_all", "unknown"])
        .optional()
        .describe("Only rows with this result."),
      q: z.string().max(320).optional().describe("Substring of the address."),
    },
    query: ["cursor", "limit", "status", "q"],
    list: true,
    output: anyObject,
  },
  {
    name: "getprospect.verifications.start",
    title: "Start Bulk Verification",
    description:
      "Confirm a job that is awaiting_confirmation and start it. Costs wallet money per billable row, charged now.",
    kind: "create",
    spends: true,
    method: "POST",
    path: "/v2/email-verifications/{id}/start",
    input: { id, idempotency_key: idempotencyKey },
    output: verification,
  },
  {
    name: "getprospect.verifications.history",
    title: "Single Verification History",
    description:
      "List single email verifications of the last 30 days, newest first. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/email-verifications/history",
    input: { page, per_page: perPage(100, 25) },
    query: ["page", "per_page"],
    list: true,
    output: anyObject,
  },
  {
    name: "getprospect.verifications.inspect",
    title: "Inspect Email File",
    description:
      "Read the head of an uploaded file to find its email column before creating a bulk verification. Stores nothing. Free.",
    kind: "read",
    method: "POST",
    path: "/v2/email-verifications/inspect",
    input: {
      file_key: z.string().max(512).describe("Key of the uploaded file."),
    },
    data: ["file_key"],
    output: anyObject,
  },
];
