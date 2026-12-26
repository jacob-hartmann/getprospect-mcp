# GetProspect MCP Server

[![CI](https://github.com/jacob-hartmann/getprospect-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/jacob-hartmann/getprospect-mcp/actions/workflows/ci.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/jacob-hartmann/getprospect-mcp/badge)](https://scorecard.dev/viewer/?uri=github.com/jacob-hartmann/getprospect-mcp)
[![npm version](https://img.shields.io/npm/v/getprospect-mcp.svg)](https://www.npmjs.com/package/getprospect-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A [Model Context Protocol](https://modelcontextprotocol.io/) (MCP) server for the [GetProspect](https://getprospect.com) lead generation platform. It lets AI assistants such as Claude search for leads, find and verify emails, save contacts and manage the rest of a GetProspect workspace.

## Features

- One tool for each operation of the GetProspect API v2 (86 tools). The only one left out is the live event stream (`GET /v2/events`); use webhooks instead.
- MCP revision 2026-07-28, while still serving 2025-era clients.
- Resources, resource templates with completion, and prompts.
- stdio and Streamable HTTP transports.
- Optional tool filtering and a read-only mode.

GetProspect charges email credits or wallet money for some operations. The tools that do say so in their descriptions.

## Installation

Requires [Node.js](https://nodejs.org/) 22 or later.

### Using npx (recommended)

```bash
npx getprospect-mcp
```

### Using npm

```bash
npm install -g getprospect-mcp
getprospect-mcp
```

## Configuration

### Environment Variables

| Variable                   | Required | Description                                                        |
| -------------------------- | -------- | ------------------------------------------------------------------ |
| `GETPROSPECT_API_KEY`      | Yes      | API key from [GetProspect](https://app.getprospect.com/api)        |
| `GETPROSPECT_API_BASE_URL` | No       | Override the API base URL (default: `https://api.getprospect.com`) |
| `GETPROSPECT_TOOLSETS`     | No       | Comma-separated tool groups to load (default: all)                 |
| `GETPROSPECT_READ_ONLY`    | No       | `true` registers only tools that change and spend nothing          |
| `MCP_TRANSPORT`            | No       | `stdio` (default) or `http`                                        |
| `MCP_SERVER_HOST`          | No       | HTTP server host (default: `127.0.0.1`)                            |
| `MCP_SERVER_PORT`          | No       | HTTP server port (default: `3000`)                                 |

The full tool list is large (about 200 kB of schemas). Set `GETPROSPECT_TOOLSETS`, for example `account,search,contacts,lists`, to load less. The groups are `account`, `email`, `verifications`, `search`, `contacts`, `companies`, `lists`, `jobs`, `trash`, `webhooks`, `blocklist`, `properties`.

In read-only mode, `getprospect.search.leads` stays available without its `enrich_email` and `enrich_phone` inputs.

### HTTP mode

The HTTP endpoint has no client authentication, so if you set `MCP_SERVER_HOST` to a non-loopback address, anyone who can reach the port can use your GetProspect account (the server warns about this at startup). Keep it on loopback unless something in front of it controls access. Browser requests are accepted from localhost origins only, the `Host` header is checked when bound to loopback, and request bodies are limited to 100 kB.

### Claude Desktop Configuration

Add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "getprospect": {
      "command": "npx",
      "args": ["-y", "getprospect-mcp"],
      "env": {
        "GETPROSPECT_API_KEY": "your-api-key-here"
      }
    }
  }
}
```

## Tools

### account

| Tool                                 | What it does            |
| ------------------------------------ | ----------------------- |
| `getprospect.validate`               | Current User            |
| `getprospect.account.credits`        | Credit Balances         |
| `getprospect.account.subscription`   | Subscription            |
| `getprospect.account.usageSummary`   | Usage Summary           |
| `getprospect.account.rateLimits`     | Rate Limits             |
| `getprospect.account.apiLogs`        | Request Logs            |
| `getprospect.notifications.list`     | List Notifications      |
| `getprospect.notifications.markRead` | Mark Notifications Read |

### email

| Tool                           | What it does       |
| ------------------------------ | ------------------ |
| `getprospect.email.find`       | Find Email         |
| `getprospect.email.verify`     | Verify Email       |
| `getprospect.email.find_get`   | Find Email (GET)   |
| `getprospect.email.verify_get` | Verify Email (GET) |

### verifications

| Tool                                | What it does                |
| ----------------------------------- | --------------------------- |
| `getprospect.verifications.list`    | List Bulk Verifications     |
| `getprospect.verifications.create`  | Create Bulk Verification    |
| `getprospect.verifications.get`     | Get Bulk Verification       |
| `getprospect.verifications.cancel`  | Cancel Bulk Verification    |
| `getprospect.verifications.results` | Bulk Verification Results   |
| `getprospect.verifications.start`   | Start Bulk Verification     |
| `getprospect.verifications.history` | Single Verification History |
| `getprospect.verifications.inspect` | Inspect Email File          |

### search

| Tool                                | What it does                |
| ----------------------------------- | --------------------------- |
| `getprospect.search.leads`          | Search People               |
| `getprospect.search.companies`      | Search Companies            |
| `getprospect.search.fast`           | Search Suggestions          |
| `getprospect.search.matchingTitles` | Preview Matching Job Titles |
| `getprospect.search.smartJobTitles` | Smart Job Titles            |
| `getprospect.search.enums`          | List Filter Vocabularies    |
| `getprospect.search.enum`           | Get Filter Vocabulary       |

### contacts

| Tool                                  | What it does             |
| ------------------------------------- | ------------------------ |
| `getprospect.contacts.get`            | Get Person               |
| `getprospect.email.lookup`            | Enrich Person            |
| `getprospect.contacts.bulkEnrich`     | Bulk Enrich People       |
| `getprospect.phone.find`              | Find Phone               |
| `getprospect.contacts.count`          | Count People             |
| `getprospect.contacts.previewCredits` | Preview Save Credits     |
| `getprospect.contacts.create`         | Save People              |
| `getprospect.contacts.saveSearch`     | Save a Whole Search      |
| `getprospect.contacts.enrichSearch`   | Find Phones for a Search |
| `getprospect.contacts.update`         | Edit Saved Person        |
| `getprospect.contacts.delete`         | Move People to Trash     |

### companies

| Tool                               | What it does            |
| ---------------------------------- | ----------------------- |
| `getprospect.companies.get`        | Get Company             |
| `getprospect.companies.enrich`     | Enrich Company          |
| `getprospect.companies.bulkEnrich` | Bulk Enrich Companies   |
| `getprospect.companies.create`     | Save Companies          |
| `getprospect.companies.update`     | Edit Saved Company      |
| `getprospect.companies.delete`     | Move Companies to Trash |

### lists

| Tool                                | What it does               |
| ----------------------------------- | -------------------------- |
| `getprospect.lists.list`            | List Lists                 |
| `getprospect.lists.get`             | Get List                   |
| `getprospect.lists.create`          | Create List                |
| `getprospect.lists.update`          | Rename List                |
| `getprospect.lists.delete`          | Delete List                |
| `getprospect.lists.addContacts`     | Add People to List         |
| `getprospect.lists.removeContacts`  | Remove People from List    |
| `getprospect.lists.setContacts`     | Set People's Lists         |
| `getprospect.lists.removeCompanies` | Remove Companies from List |
| `getprospect.lists.setCompanies`    | Set Companies' Lists       |

### jobs

| Tool                                      | What it does              |
| ----------------------------------------- | ------------------------- |
| `getprospect.jobs.get`                    | Get Job                   |
| `getprospect.exports.contacts`            | Export People             |
| `getprospect.exports.companies`           | Export Companies          |
| `getprospect.exports.get`                 | Get Export                |
| `getprospect.enrichments.createContacts`  | Create People Enrichment  |
| `getprospect.enrichments.createCompanies` | Create Company Enrichment |
| `getprospect.enrichments.list`            | List Enrichments          |
| `getprospect.enrichments.get`             | Get Enrichment            |
| `getprospect.enrichments.cancel`          | Cancel Enrichment         |
| `getprospect.enrichments.results`         | Enrichment Results        |

### trash

| Tool                        | What it does       |
| --------------------------- | ------------------ |
| `getprospect.trash.list`    | List Trash         |
| `getprospect.trash.restore` | Restore from Trash |

### webhooks

| Tool                                | What it does          |
| ----------------------------------- | --------------------- |
| `getprospect.webhooks.list`         | List Webhooks         |
| `getprospect.webhooks.create`       | Create Webhook        |
| `getprospect.webhooks.get`          | Get Webhook           |
| `getprospect.webhooks.update`       | Update Webhook        |
| `getprospect.webhooks.delete`       | Delete Webhook        |
| `getprospect.webhooks.deliveries`   | Webhook Deliveries    |
| `getprospect.webhooks.rotateSecret` | Rotate Webhook Secret |
| `getprospect.webhooks.test`         | Send Test Event       |

### blocklist

| Tool                                  | What it does           |
| ------------------------------------- | ---------------------- |
| `getprospect.blocklist.listContacts`  | List Blocked People    |
| `getprospect.blocklist.addContacts`   | Block People           |
| `getprospect.blocklist.removeContact` | Unblock Person         |
| `getprospect.blocklist.listCompanies` | List Blocked Companies |
| `getprospect.blocklist.addCompanies`  | Block Companies        |
| `getprospect.blocklist.removeCompany` | Unblock Company        |

### properties

| Tool                               | What it does            |
| ---------------------------------- | ----------------------- |
| `getprospect.properties.list`      | List Custom Fields      |
| `getprospect.properties.create`    | Create Custom Field     |
| `getprospect.properties.update`    | Update Custom Field     |
| `getprospect.properties.delete`    | Delete Custom Field     |
| `getprospect.properties.values`    | Get Custom Field Values |
| `getprospect.properties.setValues` | Set Custom Field Values |

## Resources

| URI                                 | Content                                                |
| ----------------------------------- | ------------------------------------------------------ |
| `getprospect://lists`               | People and company lists (first 100)                   |
| `getprospect://properties`          | Custom fields                                          |
| `getprospect://lists/{id}`          | One list; `id` has completion                          |
| `getprospect://lists/{id}/contacts` | First 100 people of a people list; `id` has completion |
| `getprospect://contacts/{id}`       | One person                                             |
| `getprospect://companies/{id}`      | One company                                            |

Reading a resource never spends credits.

## Prompts

| Prompt           | Job                                     |
| ---------------- | --------------------------------------- |
| `find-leads`     | Search for leads and save the good ones |
| `enrich-contact` | Look up one person                      |
| `verify-emails`  | Bulk verify a list of addresses         |
| `export-list`    | Export a list to CSV or XLSX            |
| `setup-api-key`  | Configure the API key                   |

## Development

```bash
# Install dependencies
pnpm install

# Run in development mode (stdio)
pnpm run dev

# Run in development mode (HTTP)
pnpm run dev:http

# Run checks
pnpm run check

# Build
pnpm run build
```

### Debugging

You can use the [MCP Inspector](https://github.com/modelcontextprotocol/inspector) to debug the server:

```bash
# Run from source
pnpm inspect

# Run from built output
pnpm inspect:dist
```

`pnpm inspect` loads `.env` automatically via `dotenv` (see `.env.example`).

## Troubleshooting

### Missing API Key

If you see an authentication error, ensure `GETPROSPECT_API_KEY` is set correctly in your environment or MCP client configuration. You can generate a key at [GetProspect API settings](https://app.getprospect.com/api).

### Insufficient Credits

Email finding, verification, saving people, exports and phone lookups spend credits or wallet money. `getprospect.account.credits` shows the balances.

### Rate Limiting

The API enforces rate limits. The server retries a 429 when the wait is 30 seconds or less and reports the `Retry-After` value otherwise. A request that spends credits is retried only after a 429. `getprospect.account.rateLimits` shows the current windows.

### Debugging with MCP Inspector

If tools are not behaving as expected, use the MCP Inspector to send requests directly and inspect raw responses:

```bash
pnpm inspect
```

This launches an interactive UI where you can call individual tools, view request/response payloads, and diagnose issues.

## Contributing

Contributions are welcome! Please see [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines on how to contribute to this project.

## Security

See [SECURITY.md](./SECURITY.md) for security policy and reporting vulnerabilities.

## Support

This is a community project provided "as is" with **no guaranteed support**. See [SUPPORT.md](./SUPPORT.md) for details.

## License

MIT © Jacob Hartmann
