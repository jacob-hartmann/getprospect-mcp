import { z } from "zod";
import type { ToolDef } from "./define.js";
import { anyObject, cursor, objectId, page, perPage } from "./schemas.js";

export const accountTools: ToolDef[] = [
  {
    name: "getprospect.validate",
    title: "Current User",
    description:
      "Return the user, workspace and authentication method behind the API key. Use it as a connection test. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/me",
    output: z.looseObject({
      id: z.string().nullish(),
      email: z.string().nullish(),
      workspace: z.looseObject({}).nullish(),
    }),
  },
  {
    name: "getprospect.account.credits",
    title: "Credit Balances",
    description:
      "Return email search and verification credits and the wallet balance in USD. Check it before any call that spends credits or wallet money. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/credits",
    output: z.looseObject({
      email_search: z.unknown(),
      reset_at: z.string().nullish(),
      wallet: z.looseObject({ balance: z.number().nullish() }).nullish(),
    }),
  },
  {
    name: "getprospect.account.subscription",
    title: "Subscription",
    description:
      "Return the workspace plan, billing cycle and add-ons. data is null without a subscription. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/billing/subscription",
    output: anyObject,
  },
  {
    name: "getprospect.account.usageSummary",
    title: "Usage Summary",
    description:
      "Credits spent and requests made over an inclusive UTC date range of at most 62 days. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/usage/summary",
    input: {
      from: z.iso.date().describe("First UTC day, YYYY-MM-DD."),
      to: z.iso.date().describe("Last UTC day, YYYY-MM-DD."),
      group_by: z
        .enum(["day", "source"])
        .describe("day for a time series, source for channel/action rows."),
      users: z
        .string()
        .max(5000)
        .regex(/^[0-9a-fA-F]{24}(,[0-9a-fA-F]{24})*$/)
        .optional()
        .describe("Comma-separated user ids (workspace admins only)."),
      channel: z
        .enum(["app", "extension", "sheets", "api", "mcp"])
        .optional()
        .describe("Only this channel."),
      action: z
        .enum([
          "search",
          "enrich",
          "enrichment",
          "save",
          "export",
          "csv_enrichment",
          "email_verify",
          "lookup",
          "other",
        ])
        .optional()
        .describe("Only this action."),
      entity: z
        .enum(["people", "companies"])
        .optional()
        .describe("Only this entity."),
    },
    query: ["from", "to", "group_by", "users", "channel", "action", "entity"],
    output: anyObject,
  },
  {
    name: "getprospect.account.rateLimits",
    title: "Rate Limits",
    description:
      "Return the plan's request limits, units used and seconds until each window resets. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/rate-limits",
    output: anyObject,
  },
  {
    name: "getprospect.account.apiLogs",
    title: "Request Logs",
    description:
      "Requests made with your API keys in the last 15 days, newest first. Pass metadata next_cursor as before for the next page. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/api-logs",
    input: {
      per_page: perPage(500, 100),
      before: cursor,
      key_id: objectId("API key").optional(),
    },
    query: ["per_page", "before", "key_id"],
    list: true,
    output: anyObject,
  },
  {
    name: "getprospect.notifications.list",
    title: "List Notifications",
    description: "List workspace notifications, newest first. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/notifications",
    input: {
      page,
      per_page: perPage(100, 20),
      read: z.boolean().optional().describe("Only read or only unread."),
    },
    query: ["page", "per_page", "read"],
    list: true,
    output: z.looseObject({ id: z.string().nullish() }),
  },
  {
    name: "getprospect.notifications.markRead",
    title: "Mark Notifications Read",
    description:
      "Mark notifications read for the whole workspace, by id or all at once. Send ids or all, not both.",
    kind: "write",
    method: "POST",
    path: "/v2/notifications/mark-read",
    input: {
      ids: z
        .array(objectId("Notification"))
        .min(1)
        .max(100)
        .optional()
        .describe("Notification ids."),
      all: z.boolean().optional().describe("Mark everything read."),
    },
    output: anyObject,
  },
];
