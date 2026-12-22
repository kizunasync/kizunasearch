# Publish precise Markdown and an installable skill

[Execution index](../README.md) · [Shared instructions](../../../CONVENTIONS.md) · [Verification](../verification.md)

A fresh agent starts at `/llms.txt`, opens `/agents/start.md`, identifies the release and locates one runnable recipe. Every operation has a URL that returns usable Markdown without a browser. The SDK, CLI, API and MCP resources share the same versioned examples and diagnostics.

Use [the documentation map](../documentation.md) to assign page ownership. Every implementation job writes the associated source fragment and example before handoff. These integration jobs assemble the material, expose missing content and run retrieval tests. Keep internal planning, operator evidence, customer identifiers and secrets out of all public exports.

Verify the [public repository](https://github.com/kizunasync/kizunasearch) and the website skill in separate clean projects. The README badge links to the [skills.sh listing](https://skills.sh/kizunasync/kizunasearch). The installation section links to the source. Check discovery separately before claiming an install count. Follow [skills.sh discovery](https://skills.sh/docs/faq) and the [Agent Skills format](https://agentskills.io/specification).

## D01 Build the Markdown compiler and coverage inventory

Assign this work to `cursor-developer`. It depends on `C05`, `F03`, `OP02`.

**Owned paths**

`tools/docs/`, `docs/content/manifest.json`, `tests/documentation/compiler/`, `tools/checks/D01.json`.

1. Implement typed page metadata, unique IDs, version ranges, canonical paths, aliases and cross-links. Expand code includes, tabs and interactive examples to stable plain Markdown. Preserve language fences and code line breaks.
2. Generate the coverage inventory from contracts, CLI descriptors, SDK methods and diagnostics. Fail on a missing page, stale option, duplicate ID, broken anchor, orphan, stale example or an internal-only path.

**Acceptance**

- Use miniature fixtures with duplicate anchors, non-ASCII headings, invalid frontmatter, two versions, a hidden operation and an invalid sample. A deterministic second build produces the same bytes.

**Verification**

```sh
python3 -B tools/verify.py D01
```

## D02 Write installation and operations guides

Assign this work to `cursor-developer`. It depends on `D01`, `R06`, `I05`, `U05`.

**Owned paths**

`docs/content/start/`, `docs/content/install/`, `docs/content/operate/`, `docs/content/errors/`, `tests/documentation/install/`, `tools/checks/D02.json`.

1. Write separate Cloud, self-hosted, local and export-only recipes. Describe capability checks, grants, the first approved plan, test search, upgrades, reindexing, rotation, recovery, disconnect and removal. Incorporate the feature-owned fragments.
2. Provide one page per diagnostic with symptoms, causes, command, expected output, correction and authority required. Include zero scores, missing rows, denied grants, stale review, unsupported version and post-commit uncertainty.

**Acceptance**

- Validate commands against the binary's actual help. Walk the stale-plan and access-denied paths on fixture transports. A recovery article must never recommend forced approval, a reset or a policy bypass.

**Verification**

```sh
python3 -B tools/verify.py D02
```

## D03 Publish the complete interface reference

Assign this work to `cursor-developer`. It depends on `D01`, `V08`, `I07`, `S03`, `S04`, `S05`, `S06`, `S07`, `S08`.

**Owned paths**

`docs/content/reference/`, `docs/content/search/`, `docs/content/recipes/`, `tests/documentation/reference/`, `tools/checks/D03.json`.

1. Generate pages for each CLI operation, option, API route, MCP tool, SDK method, configuration field and result property. Include side effects, defaults, valid combinations, required privilege, request, expected response and common failures.
2. Write recipes for multilingual search, matching, facets, grouping, text and geographic proximity, semantic mode, hybrid results, model access, retries and costs. Explain bounded counts and the two RPC shapes. Cross-link the working demos.

**Acceptance**

- Walk the inventory in both directions. Every documented call is present and every public symbol has a release-specific page. Validate typed bodies and expected outputs in each supported runtime.

**Verification**

```sh
python3 -B tools/verify.py D03
```

## D04 Make the same corpus searchable offline and online

Assign this work to `cursor-developer`. It depends on `D02`, `D03`, `W02`.

**Owned paths**

`tools/docs-index/`, `crates/kizunasearch-cli/src/docs/`, `crates/kizunasearch-mcp/src/resources/`, `docs/.vitepress/theme/search/`, `tests/documentation/retrieval/`, `tools/checks/D04.json`.

1. Publish llms.txt, llms-full.txt, agents/start.md, docs/index.json and individual Markdown URLs. Generate a versioned offline index and checksum for the CLI. Serve resource metadata from the same immutable corpus.
2. Index exact identifiers, aliases, flags, headings and symptoms. Use the released search API for live docs and bounded local retrieval for bootstrap help. Support docs search, docs read and section-specific retrieval. Keep older versions addressable.

**Acceptance**

- Exact codes and command names rank first. The symptom suite finds the intended answer in the top three. Compare offline, HTTP and serialized resource text for the same version with no network in the offline lane.

**Verification**

```sh
python3 -B tools/verify.py D04
```

## D05 Package the skill and its website prompt

Assign this work to `cursor-developer`. It depends on `D04`, `W06`.

**Owned paths**

`skills/kizunasearch/`, `tools/skill/`, `README.md`, `docs/content/agents/`, `tests/documentation/skill/`, `tools/checks/D05.json`.

1. Generate SKILL.md and the four relative references from the release docs. Match the folder and frontmatter name. Keep the entry short and reference the versioned guide. Add skill display and a common install prompt for all public surfaces through generated resources.
2. Prepare the README badge and repository install command following the product plan. Keep private-source limitations visible until the public listing is verified. Keep fallback instructions usable without the skill.

**Acceptance**

- Validate frontmatter and every relative link in a clean copy. Confirm the quickstart, CLI, website prompt, README and serialized MCP resource agree. The prompt requests a reviewed plan and never grants permission.

**Verification**

```sh
python3 -B tools/verify.py D05
```

## OP10 Test installation by a new agent

The orchestrator owns this checkpoint. It depends on `D05`, `OP07`, `W07`.

1. Run three separate authorized sessions with clean state. Give one the published Markdown entry point, one the project-scoped skill and one offline CLI help. Supply only the task, target and normal scoped approval mechanism.
2. Require a first search, a field-weight change, recovery after a stale grant and a second query. Record calls, retries, missing facts and the resulting role-specific outputs. Check local skill discovery and the real public listing separately.

**Acceptance**

- Each route completes without hidden implementation hints, unauthorized changes or leaked credentials. Distinguish offline documentation access from network access needed to reach Supabase. Keep a failed or unavailable lane open.
