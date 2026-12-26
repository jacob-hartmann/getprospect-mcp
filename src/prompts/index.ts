/** MCP prompts for the multi-step jobs people come to GetProspect for. */

import type { GetPromptResult, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const user = (text: string): GetPromptResult => ({
  messages: [
    { role: "user" as const, content: { type: "text" as const, text } },
  ],
});

/** Lines for the arguments the user filled in. */
const given = (args: Record<string, string | undefined>): string =>
  Object.entries(args)
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}: ${String(value)}\n`)
    .join("");

export function registerPrompts(server: McpServer): void {
  server.registerPrompt(
    "find-leads",
    {
      title: "Find Leads",
      description: "Search for leads, then save the good ones.",
      argsSchema: z.object({
        title: z.string().optional().describe("Job title, for example CTO."),
        company: z.string().optional().describe("Company name."),
      }),
    },
    (args) =>
      user(
        `Help me find leads with GetProspect.\n${given(args)}\n` +
          "1. Ask me for any missing criteria (titles, industry, size, location).\n" +
          "2. Get exact filter values with getprospect.search.fast.\n" +
          "3. Run getprospect.search.leads without enrichment and show the results.\n" +
          "4. Before saving, run getprospect.contacts.previewCredits and ask me to confirm the cost.\n" +
          "5. Save with getprospect.contacts.create into a list from getprospect.lists.list or getprospect.lists.create."
      )
  );

  server.registerPrompt(
    "enrich-contact",
    {
      title: "Enrich Contact",
      description: "Look up one person and optionally save them.",
      argsSchema: z.object({
        linkedin_url: z.string().optional().describe("LinkedIn profile URL."),
        email: z.string().optional().describe("Email address."),
      }),
    },
    (args) =>
      user(
        `Help me enrich a contact with GetProspect.\n${given(args)}\n` +
          "1. If you have no identifier, ask for a LinkedIn URL, an email, or a name and company.\n" +
          "2. Tell me that revealing a new email costs 1 credit, then call getprospect.email.lookup.\n" +
          "3. Only if I ask for a phone number, call getprospect.phone.find (costs wallet money).\n" +
          "4. Show the profile and offer to save it with getprospect.contacts.create."
      )
  );

  server.registerPrompt(
    "verify-emails",
    {
      title: "Verify an Email List",
      description: "Bulk verify addresses and summarize the results.",
    },
    () =>
      user(
        "Help me verify a list of email addresses with GetProspect.\n" +
          "1. Ask for the addresses, then check getprospect.account.credits and confirm the cost with me.\n" +
          "2. Call getprospect.verifications.create once.\n" +
          "3. Poll getprospect.verifications.get. If it is awaiting_confirmation, ask me before getprospect.verifications.start.\n" +
          "4. When completed, read getprospect.verifications.results and summarize valid, invalid and accept_all."
      )
  );

  server.registerPrompt(
    "export-list",
    {
      title: "Export a List",
      description: "Export a saved list to CSV or XLSX.",
    },
    () =>
      user(
        "Help me export a GetProspect list.\n" +
          "1. Show my lists with getprospect.lists.list and ask which one.\n" +
          "2. For a people list use getprospect.exports.contacts and confirm the possible credit cost first; for a company list use getprospect.exports.companies.\n" +
          "3. Select with filters.lists.include set to the list id.\n" +
          "4. Poll getprospect.exports.get until status is done and give me the file link."
      )
  );

  server.registerPrompt(
    "setup-api-key",
    {
      title: "Set Up API Key",
      description: "Configure the GetProspect API key.",
    },
    () =>
      user(
        "Help me set up my GetProspect API key for this MCP server.\n" +
          "1. Create a key at https://app.getprospect.com/api.\n" +
          "2. Set GETPROSPECT_API_KEY in the MCP client's server configuration. Do not paste the key into this chat.\n" +
          "3. Restart the server.\n" +
          "4. Check the connection with getprospect.validate."
      )
  );
}
