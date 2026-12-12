# Agent and human documentation map

Publish release-specific instructions from one Markdown corpus. The [draft skill](reference/skill/README.md) is a working example of the directory layout. The future public corpus starts at `https://search.kizunasync.com/llms.txt`. It must serve a developer using the website, a client with no JavaScript and an agent working with only the installed CLI.

## Required routes and owners

| Source | Public output | Required contents and test |
| --- | --- | --- |
| D01 and the contract inventory | `/docs/index.json` | One versioned record per page and section. Duplicate IDs, unresolved links and unowned public symbols fail the build. |
| D02 | `/agents/start.md` and `/install/{cloud,self-hosted,local,export}.md` | Identify the current project, target and role, make a safe plan and verify a visible result. Test each environment separately. |
| D02 and R06 | `/operations/`, `/errors/{code}.md` | Give the symptom, probable causes, read-only checks, safe recovery, required authority and expected output. Include pending and lost-response cases. |
| D03 and each feature owner | `/config/`, `/search/`, `/recipes/` | Cover every config field, supported SQL type, default, conflict and feature gate. Pair expected hits with one negative example. |
| D03 and I02–I07 | `/cli/{command}.md`, `/api/{operation}.md`, `/mcp/{tool}.md` | Document inputs, permissions, prompts, effects, JSON, stream completion, errors, idempotency and equivalent calls. Each flag has a stable fragment. |
| D03 and S02–S09 | `/sdk/{language}/{method}.md`, `/examples/cmdk.md` | Publish native client setup, auth lifecycle, filters, highlighting, cancellation, empty states, methods and runnable applications. |
| D04 | `/llms.txt`, `/llms-full.txt`, versioned raw pages and offline index | Include the task menu, full text and independent section URLs. Verify old versions and raw MIME types without JavaScript. |
| D05 | `/agents/skill.md`, CLI skill display and README | Explain installation from an authorized source, fallback to Markdown, version pinning and the difference between installing instructions and changing the database. |

Keep the latest stable canonical path and an immutable `/v/{version}/` mirror. Send older installations to their matching version. Add an explicit version switch and avoid silent cross-version redirects. Generate public artifacts from allowlisted source collections. Exclude internal planning, reference snapshots, private evidence, test tokens, generated migration targets and operator notes.

## Page contract

A page declares a permanent ID, title, version range, owner, language, aliases, prerequisites, permissions, side effects, operations, error codes and related pages. The manifest additionally records canonical HTML, raw Markdown, heading anchors, content hash, retrieval text and validation evidence. Do not expose local file paths in public JSON.

Open with the outcome and minimum prerequisites. State what changes and how the reader can verify it. Put one complete runnable example beside its expected result and a realistic failure. Include units, null behavior, defaults and bounds next to their fields. Spell out the next safe action after a partial failure. Where an action is privileged, include a read-only alternative.

For `PLAN_STALE`, show how a previously reviewed field or grant changed. Present the original target, a fresh inspection, the new diff and the reason the old approval is invalid. Link to the matching plan, status and apply pages. Never suggest replaying the old digest with stronger flags.

## Agent retrieval tests

| Search | First useful destination | Evidence in the returned section |
| --- | --- | --- |
| `PLAN_STALE` | Exact error reference | Explain what drifted and why a new approval is needed. |
| `--agent=yes` | Caller selection | Show JSON defaults and the no-prompt behavior. |
| “My published product is missing” | Visibility diagnostics | Check the role, row rule, RLS and filters before changing ranking. |
| “Everything scores zero” | Role-specific index plan | Explain the difference between index and sequential scans and check the actual application role. |
| “The map returns a faraway café” | Coordinate validation | Check longitude order, units, the viewport and origin. |
| “My embeddings are old” | Queue and generations | Check input hashes, freshness, failed jobs and the authorized retry path. |
| “Install without a public connection” | Private network guide | Use an operator-controlled profile or export. Leave remote changes disabled. |
| “Use a command palette” | cmdk example | Explain server ordering, highlight ranges, cancellation and the two keyboard shortcuts. |

Run these cases against live search, the offline index and the exported resource corpus. Exact identifiers must resolve first. Symptom queries must return the expected section among the first three results. Keep a separate unseen set for release review. Report the matching version, rank, destination and missing facts for every miss.

## Release process

1. Extract new operations, accepted flags, public fields and error codes from the frozen candidate. Compare them with the previous version and require a reviewed change for every removal.
2. Expand code includes, translate interactive tabs to labeled Markdown sections and check runnable examples on the appropriate fixture. Preserve explicit failure cases.
3. Generate the website, plain-text package, versioned index, CLI resources, agent references and example downloads. Compare all shared examples and their hashes.
4. Use a clean consumer to verify the skill's relative links, then exercise the three independent installation journeys in OP10. A passing skill install does not prove public directory discovery.
5. After approved deployment, request the actual canonical URLs, inspect raw response bodies, replay public snippets and finish both [production audits](../../PLAN.md#final-website-validation).
