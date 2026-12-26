import { z } from "zod";
import type { ToolDef } from "./define.js";
import { anyObject, objectId, webhook } from "./schemas.js";

const id = objectId("Webhook");

const page = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Page number, starting at 1.");

const perPageFixed = z
  .union([z.literal(25), z.literal(50), z.literal(100)])
  .optional()
  .describe("Rows per page (default 25).");

const events = z
  .array(
    z.enum([
      "person.saved",
      "person.email_found",
      "company.saved",
      "job.finished",
      "sequence.email_sent",
      "sequence.email_replied",
      "sequence.email_bounced",
      "sequence.lead_unsubscribed",
      "sequence.lead_category_updated",
    ])
  )
  .min(1)
  .max(10);

const config = {
  description: z.string().max(200).nullable().optional().describe("Note."),
  api_version: z.enum(["2026-10"]).optional().describe("Payload version."),
  sequence_ids: z
    .array(z.string())
    .max(50)
    .optional()
    .describe("Limit sequence events to these sequences."),
  reply_categories: z
    .array(
      z.enum([
        "interested",
        "meeting_request",
        "information_request",
        "not_interested",
        "do_not_contact",
        "out_of_office",
        "wrong_person",
        "uncategorized",
        "sender_bounce",
        "other",
      ])
    )
    .optional()
    .describe("Limit reply events to these categories."),
};

export const webhookTools: ToolDef[] = [
  {
    name: "getprospect.webhooks.list",
    title: "List Webhooks",
    description:
      "List webhook subscriptions, newest first, without secrets. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/webhooks",
    input: {
      page,
      per_page: perPageFixed,
      status: z
        .enum(["active", "paused", "disabled"])
        .optional()
        .describe("Only this status."),
      sequence_id: z.string().optional().describe("Only for this sequence."),
    },
    query: ["page", "per_page", "status", "sequence_id"],
    list: true,
    output: webhook,
  },
  {
    name: "getprospect.webhooks.create",
    title: "Create Webhook",
    description:
      "Subscribe a public https URL to events; it will receive workspace data. The result includes the signing secret, which is shown only by create and rotateSecret.",
    kind: "write",
    method: "POST",
    path: "/v2/webhooks",
    input: {
      url: z.url().max(2048).describe("Public https URL."),
      events: events.describe("Event types."),
      type: z.enum(["https", "slack"]).optional().describe("Receiver type."),
      ...config,
    },
    output: webhook,
  },
  {
    name: "getprospect.webhooks.get",
    title: "Get Webhook",
    description: "Read one webhook subscription, without its secret. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/webhooks/{id}",
    input: { id },
    output: webhook,
  },
  {
    name: "getprospect.webhooks.update",
    title: "Update Webhook",
    description:
      "Change a webhook's URL, events, description or status (active or paused).",
    kind: "destroy",
    method: "PATCH",
    path: "/v2/webhooks/{id}",
    input: {
      id,
      url: z.url().max(2048).optional().describe("Public https URL."),
      events: events.optional().describe("Event types."),
      status: z.enum(["active", "paused"]).optional().describe("New status."),
      ...config,
    },
    output: webhook,
  },
  {
    name: "getprospect.webhooks.delete",
    title: "Delete Webhook",
    description: "Unsubscribe a webhook; deliveries stop at once.",
    kind: "destroy",
    method: "DELETE",
    path: "/v2/webhooks/{id}",
    input: { id },
    output: z.unknown(),
  },
  {
    name: "getprospect.webhooks.deliveries",
    title: "Webhook Deliveries",
    description: "List delivery attempts of the last 30 days. Free.",
    kind: "read",
    method: "GET",
    path: "/v2/webhooks/{id}/deliveries",
    input: {
      id,
      page,
      per_page: perPageFixed,
      status: z
        .enum(["pending", "succeeded", "failed"])
        .optional()
        .describe("Only this outcome."),
    },
    query: ["page", "per_page", "status"],
    list: true,
    output: anyObject,
  },
  {
    name: "getprospect.webhooks.rotateSecret",
    title: "Rotate Webhook Secret",
    description:
      "Replace the signing secret; the old one stops at once. The new secret is returned only here.",
    kind: "replace",
    method: "POST",
    path: "/v2/webhooks/{id}/rotate-secret",
    input: { id },
    output: webhook,
  },
  {
    name: "getprospect.webhooks.test",
    title: "Send Test Event",
    description:
      "Send a signed webhook.test event now and report whether it was delivered.",
    kind: "create",
    method: "POST",
    path: "/v2/webhooks/{id}/test",
    input: { id },
    output: z.looseObject({ delivered: z.boolean().nullish() }),
  },
];
