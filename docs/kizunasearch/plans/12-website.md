# Make the website a working search example

[Execution index](../README.md) · [Shared instructions](../../../CONVENTIONS.md) · [Verification](../verification.md)

Publish the public VitePress site at `https://search.kizunasync.com/`. Use live Supabase data from an isolated, read-only demo project. The root page starts with an editable product search and results. Use **Try search**, **Configure search**, **Read the docs** and **Copy setup prompt** as direct actions. Keep the product editor, demo data and project credentials on distinct service boundaries.

Follow the live example in [Open Bio Page](https://openbio.page/) and the component-to-code interaction in [Expo Apple Sign In](https://exsi.smartsquad.io/). Use the familiar instant feedback of [Typesense demos](https://typesense.org/docs/overview/demos.html) and the explicit area search interaction in [Algolia's geo widget](https://www.algolia.com/doc/api-reference/widgets/geo-search/js). Use original content, styling and licensed assets.

The site must still teach installation if a demo service is unavailable. Mark example screenshots and prerecorded responses as illustrations in the docs. Never serve cached fixtures as evidence of a live query. Render the initial page and all instructional text without JavaScript.

## W01 Prepare reproducible public datasets

Assign this work to `cursor-developer`. It depends on `F04`, `G01`, `L05`.

**Owned paths**

`examples/playground/data/`, `examples/playground/seed/`, `examples/playground/kizunasearch.jsonc`, `tests/fixtures/demo/`, `tools/checks/W01.json`, `docs/content/features/W01.md`.

1. Create a synthetic product catalog, places and judged queries. Keep the baseline products, an out-of-area café and a lexical-versus-semantic disagreement. Include provenance, redistribution terms, generation seed, row counts and checksum.
2. Generate a downloadable example package with application schema, search config, reviewed migration template and setup instructions. Use generated illustrations or approved assets only. Exclude analytics credentials and privileged profiles.

**Acceptance**

- Regenerate twice and compare bytes. Validate coordinates and fixture permissions. Verify the download has no secrets, private targets, local paths, generated user data or unapproved assets.

**Verification**

```sh
python3 -B tools/verify.py W01
```

## W02 Build the home page and static navigation

Assign this work to `cursor-developer`. It depends on `F03`, `OP02`.

**Owned paths**

`docs/.vitepress/config.ts`, `docs/.vitepress/theme/`, `docs/index.md`, `docs/playground/`, `docs/examples/`, `tests/browser/navigation/`, `tools/checks/W02.json`, `docs/content/features/W02.md`.

1. Build the VitePress public root, playground, examples, documentation and agent navigation. Reserve /studio/ for the separate app. Exclude internal plans and review records from navigation, builds and the sitemap.
2. Use the live search component in the hero. Put the matching code and configuration beside the results at desktop sizes and beneath an accessible switcher on small screens. Load React only on the command palette route.

**Acceptance**

- Inspect the server-rendered HTML, keyboard order and narrow layout. Every public action has a destination. The guide remains readable with scripts disabled and a failed demo request. No private plan or control API appears in the build.

**Verification**

```sh
python3 -B tools/verify.py W02
```

## W03 Implement the product playground

Assign this work to `cursor-developer`. It depends on `W01`, `W02`, `S02`.

**Owned paths**

`examples/playground/src/catalog/`, `docs/.vitepress/theme/demos/catalog/`, `tests/browser/catalog/`, `tools/checks/W03.json`, `docs/content/features/W03.md`.

1. Use one debounced SDK request per settled input. Cancel stale work. Render exact highlights, latency, counts, brand facets, price filters, ranking, reset and pagination. Show strict versus corrected matches with the changed terms.
2. Distinguish initial loading, stale pending data, no results, unavailable service, permission denial and retry. Expose result count updates without stealing keyboard focus. Keep interactions operable by keyboard and touch.

**Acceptance**

- Trace the corrected headphones query to a request and back. Compare text and count with the response, filter out a brand, reverse price order, recover a failed request and reject a late result.

**Verification**

```sh
python3 -B tools/verify.py W03
```

## W04 Synchronize the map and results list

Assign this work to `cursor-developer`. It depends on `G03`, `W03`.

**Owned paths**

`examples/playground/src/places/`, `docs/.vitepress/theme/demos/places/`, `tests/browser/places/`, `tools/checks/W04.json`, `docs/content/features/W04.md`.

1. Build a map and equivalent accessible list. Start with the public Rome fixture. Add a draggable origin, numeric radius, exact distance, nearest ordering and Search this area. Use a licensed map source with required attribution or the self-contained fixture map.
2. Keep pan separate from search until confirmation. Offer address-independent keyboard controls and a list-only route. Use the same request revision for pins, count and rows. Prompt only on deliberate device location use.

**Acceptance**

- Move the origin, narrow to 500 m, restore 1 km and pan across the wrapped fixture. Confirm pins match visible page IDs. Denying location leaves the example usable. No shared URL contains an actual device position.

**Verification**

```sh
python3 -B tools/verify.py W04
```

## W05 Demonstrate hybrid search and interpretation

Assign this work to `cursor-developer`. It depends on `W04`, `V08`.

**Owned paths**

`examples/playground/src/semantic/`, `docs/.vitepress/theme/demos/semantic/`, `tests/browser/semantic/`, `tools/checks/W05.json`, `docs/content/features/W05.md`.

1. Offer lexical, semantic and hybrid comparisons on one query, with match sources and empty highlights where appropriate. Add Interpret query, editable chips, a preview of the text sent to the model and an explicit submit.
2. Use only the quota-limited demo backend. Show which mode actually ran, model-unavailable states and lexical retry. Do not charge provider calls for intermediate keystrokes.

**Acceptance**

- Compare the café descriptions with and without category filtering. Test provider denial, a network timeout, an invalid proposal and a radius too small for the preferred result. Explicit constraints survive all paths.

**Verification**

```sh
python3 -B tools/verify.py W05
```

## W06 Keep snippets, sharing and examples in sync

Assign this work to `cursor-developer`. It depends on `W05`, `S03`, `S04`, `S05`, `S06`, `S07`, `S08`, `S09`.

**Owned paths**

`examples/playground/src/export/`, `docs/.vitepress/theme/demos/share/`, `tests/browser/snippets/`, `docs/examples/cmdk.md`, `tools/checks/W06.json`, `docs/content/features/W06.md`.

1. Render a single public request into SDK snippets, raw RPC, CLI, response and downloadable configuration. Use the supported languages only. Add the separate React cmdk route, its source link, and a copyable install prompt sourced from the agent docs.
2. Serialize a whitelist of public sample state. Keep non-demo text, private locations, authentication and internal identifiers out of links. Invalidate cached snippets on revision change. Offer copy feedback and a text fallback.

**Acceptance**

- Replay every copied snippet against fixture transports and compare the normalized request. Compare both command palette shortcuts. Open a shared link in a clean browser, verify allowed filters and inspect the URL for excluded data.

**Verification**

```sh
python3 -B tools/verify.py W06
```

## W07 Harden the public demo boundary

Assign this work to `cursor-developer`. It depends on `W06`, `I06`.

**Owned paths**

`deployment/demo/`, `tests/integration/demo/`, `docs/operations/demo.md`, `tools/checks/W07.json`, `docs/content/features/W07.md`.

1. Define the public role and allowlisted operations for a dedicated demo project. Restrict writes, administration and provider access. Enforce request limits and a separate cost ceiling for model calls. Add an emergency switch and clear user-facing failure states.
2. Keep the display project independent of management traffic. Document stale dataset alerts, restore from synthetic sources, service dependency health and redacted logging. Prepare deployment artifacts only.

**Acceptance**

- Simulate quota exhaustion, provider latency, a denied write and a missing dataset. Documentation stays accessible and no privileged key is bundled. Cached results never masquerade as newly measured latency.

**Verification**

```sh
python3 -B tools/verify.py W07
```
