import type { McpServer } from "@modelcontextprotocol/server";
import { accountTools } from "./account.js";
import { blocklistTools } from "./blocklist.js";
import { companyTools } from "./companies.js";
import { contactTools } from "./contacts.js";
import type { ToolDef } from "./define.js";
import { emailTools } from "./email.js";
import { jobTools } from "./jobs.js";
import { listTools } from "./lists.js";
import { propertyTools } from "./properties.js";
import { searchTools } from "./search.js";
import {
  readToolOptions,
  registerToolGroups,
  type ToolOptions,
} from "./toolsets.js";
import { trashTools } from "./trash.js";
import { verificationTools } from "./verifications.js";
import { webhookTools } from "./webhooks.js";

/** Groups selectable with GETPROSPECT_TOOLSETS. The order fixes tools/list. */
export const TOOL_GROUPS: Record<string, readonly ToolDef[]> = {
  account: accountTools,
  email: emailTools,
  verifications: verificationTools,
  search: searchTools,
  contacts: contactTools,
  companies: companyTools,
  lists: listTools,
  jobs: jobTools,
  trash: trashTools,
  webhooks: webhookTools,
  blocklist: blocklistTools,
  properties: propertyTools,
};

export function getToolOptions(): ToolOptions {
  return readToolOptions(Object.keys(TOOL_GROUPS));
}

export function registerTools(server: McpServer): void {
  registerToolGroups(server, TOOL_GROUPS, getToolOptions());
}
