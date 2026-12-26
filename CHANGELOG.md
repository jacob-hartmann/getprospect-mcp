# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-26

Rewrite for the GetProspect API v2. The v1 API now answers 410, so no earlier release works.

### Breaking changes

All tools use API v2 (`x-api-key` header). Tool names keep the `getprospect.` prefix, omitted below. Results are `{ data, metadata }` or `{ items, pagination, metadata }`.

| Old                     | New                                                  |
| ----------------------- | ---------------------------------------------------- |
| `search.linkedin`       | `email.lookup` with `linkedin_url`                   |
| `contacts.search`       | `search.leads` with `filters.lists.saved: "any"`     |
| `companies.search`      | `search.companies` with `filters.lists.saved: "any"` |
| `contacts.addCompanies` | none (v2 has no equivalent)                          |
| `lists.sizes`           | `lists.list` (`records_count`)                       |
| `lists.contacts`        | `search.leads` with `filters.lists.include`          |

| Tool                                                  | Change                                                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `email.find`                                          | `name`/`company` are now `full_name` or `first_name` and `last_name`, with `domain` or `company` |
| `email.lookup`                                        | Full person enrichment; reveals the email by default and can spend credits                       |
| `search.*`                                            | Nested `filters`; `per_page` is 25, 50 or 100                                                    |
| `contacts.create`, `companies.create`                 | Save database records by id, LinkedIn URL or domain                                              |
| `contacts.update`, `companies.update`                 | Only name (and for people email and phone); other data goes in custom fields                     |
| `contacts.delete`, `companies.delete`, `lists.delete` | Move to Trash, restorable for 90 days                                                            |
| `lists.create`                                        | `type` is required                                                                               |
| `properties.list`                                     | Lists custom fields                                                                              |
| `lists.addContacts`                                   | Takes `list_id` and `ids`                                                                        |

- HTTP mode is stateless: there are no sessions or `Mcp-Session-Id`.
- HTTP mode rejects browser requests whose `Origin` is not localhost, and checks `Host` when bound to loopback.

### Added

- 86 tools covering every v2 operation except the event stream, including bulk verification, exports, enrichment jobs, Trash, webhooks, block lists and custom fields.
- MCP revision 2026-07-28 with cache hints, output schemas and annotations on every tool.
- `GETPROSPECT_TOOLSETS` and `GETPROSPECT_READ_ONLY`.
- Resource templates for lists, people and companies, with completion for list ids.
- Prompts `verify-emails` and `export-list`.

### Changed

- Uses `@modelcontextprotocol/server` 2.6.0 in place of `@modelcontextprotocol/sdk`.
- Requests that spend credits are retried only after a 429.

### Fixed

- Every tool failed because the v1 API was retired.

### Security

- Redirects are not followed, so the API key cannot be sent to another host.
- Path parameters `.` and `..` are rejected.

## [0.2.0] - 2026-12-26

Dependency release. Tools, resources and prompts are unchanged. `0.1.0` was tagged
but never published to npm, so this is the first functional version there.

### Changed

- Updated runtime dependencies: `@modelcontextprotocol/sdk` 1.32.3, `express-rate-limit` 8.7.6, `helmet` 9.0.0 and `dotenv` 18.0.10.
- Updated development tooling, including TypeScript 6, Vitest 5 and ESLint 10.17, and the pinned GitHub Actions.

### Security

- Refreshed the lockfile to resolve a critical and two high advisories in `cross-spawn` (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f) and a low advisory in `hono` (GHSA-fchq-xxfc-3c5m). `pnpm audit` reports no known vulnerabilities.

## [0.1.0] - Unreleased

First functional release. The previously published `0.0.0` was a name
placeholder without a `bin` entry, so `npx getprospect-mcp` did not work.

### Added

- MCP server for the [GetProspect](https://getprospect.com) API over stdio
  (default) and Streamable HTTP (`MCP_TRANSPORT=http`).
- 27 tools:
  - Connectivity: `getprospect.validate`
  - Email: `getprospect.email.verify`, `getprospect.email.find`,
    `getprospect.email.lookup`
  - Lead search: `getprospect.search.leads`, `getprospect.search.companies`,
    `getprospect.search.linkedin`, `getprospect.search.fast`
  - Contacts: `getprospect.contacts.search`, `.get`, `.create`, `.update`,
    `.delete`, `.addCompanies`
  - Companies: `getprospect.companies.search`, `.get`, `.create`, `.update`,
    `.delete`
  - Lists: `getprospect.lists.list`, `.create`, `.update`, `.delete`,
    `.sizes`, `.addContacts`, `.contacts`
  - Properties: `getprospect.properties.list`
- Resources: `getprospect://lists`, `getprospect://properties`, and the
  `getprospect://lists/{id}/contacts` template.
- Prompts: `find-leads`, `enrich-contact`, `setup-api-key`.
- HTTP mode hardening: Helmet security headers, CORS restrictions, and rate
  limiting on `/mcp`; binds to `127.0.0.1` by default.

### Dependencies

- `@modelcontextprotocol/sdk` 1.32.2, `zod` 4.6.7, `express` 5.3,
  `express-rate-limit` 8.7, `helmet` 8.3.
- Requires Node.js 22 or later.

[1.0.0]: https://github.com/jacob-hartmann/getprospect-mcp/releases/tag/v1.0.0
[0.2.0]: https://github.com/jacob-hartmann/getprospect-mcp/releases/tag/v0.2.0
[0.1.0]: https://github.com/jacob-hartmann/getprospect-mcp/releases/tag/v0.1.0
