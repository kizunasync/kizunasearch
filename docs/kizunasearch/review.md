# Source review and architecture check

This review covers the initial prototypes. See the [alpha review](alpha-review.md) for the published CLI and website.

Reviewed on 12 December 2026. **The prototype is useful for verifying the product direction. It does not qualify as a release candidate.** There are no production KizunaSearch crates, installed migrations, managed application, published client packages or live website in this checkout. The source review covers the cmdk example, the archived Rust and Vue prototypes, the skill draft and the planning utilities. It excludes the unrelated gstack codebase, third-party libraries and generated bundles.

The most important result is a contract mismatch. The Rust experiment validates only two fixed columns and accepts weights through 100. The proposed Studio contract permits 1 through 10. A second issue affects visibility tests. A restricted product can be excluded by a brand filter even when the role policy is wrong. Always include the unfiltered hidden-row control.

## Findings before implementation

| Priority | Source and evidence | Consequence and required correction | Owner and proof |
| --- | --- | --- | --- |
| Release blocker | [Rust core](reference/rust-probe/src/core.rs#L10), lines 10–30, checks one index and one table. The key, requested audience, column permissions, row rule and actual schema are never validated. | A syntactically accepted config cannot be trusted for installation. Keep the probe out of all deployment paths. Resolve access and the full snapshot before producing a plan. | C01, C02 and P04 must reject an unauthorized field, a stale grant and a changed target before generating executable statements. |
| Major | [Rust core](reference/rust-probe/src/core.rs#L26) accepts `Some(1..=100)`. [Studio](reference/studio/Studio.vue#L98) presents `w in 10`. | Different surfaces can accept different configurations. Publish the 1–10 interval once and derive form controls and clients from that schema. | C01, C05 and U02 must agree on 0, 1, 10, 11 and 100. |
| Major | [SQL fixture](../../examples/cmdk/demo/catalog.sql#L61), lines 57–70, splits on a literal space and checks prefixes for every token. | A toy English catalog cannot establish word boundaries or ranges for tabs, punctuation, CJK text or repeated normalized words. Recover the actual match, preserve original character offsets and use the last-token prefix rule. | L02 and L03 must compare the exact highlighted substrings for the multilingual corpus. |
| Major | [Direct search](../../examples/cmdk/demo/catalog.sql#L77) caps results at 12. [Client](../../examples/cmdk/src/products.ts#L14), lines 14–19, queries those rows. | An outer filter or a count on that page cannot represent all eligible hits. The existing palette uses the direct interface appropriately. Route full application searches through the page RPC. | L04, L05 and S02 must find a matching thirteenth row after a selective filter and return exact empty-page totals. |
| Major | [Launcher](../../examples/cmdk/demo/start.mjs#L11), lines 11–12, 46–49 and 58–65, supplies ephemeral credentials through Docker process arguments and uses synchronous child calls without a timeout. | This is a disposable local example. Never pass a real project password through that mechanism. Bound each child call and readiness fetch, use scoped test secrets, redact diagnostics and preserve ownership tracking. | F05 must exercise a hanging child, failed startup and ownership mismatch. Q01 checks synthetic credential canaries. |
| Major | [Studio](reference/studio/Studio.vue#L41), lines 41–50, creates the draft from sample data. The review at lines 130–140 checks only whether an audience exists. | A local download can be a valid sample while still lacking live grant checks, an authoritative diff and target-bound approval. The sample remains visibly isolated. | U03, U04 and R03 must reject a changed project or revoked authorization while preserving the draft. |
| Moderate | [Client](../../examples/cmdk/src/products.ts#L19) uses `overrideTypes`. [ProductMenu](../../examples/cmdk/src/ProductMenu.tsx#L22) directly iterates the returned ranges. | The generic type does not validate runtime payloads. Malformed, absent or noninteger ranges require a safe decode path and a plain-text fallback. | S01, S02 and S09 must test missing ranges, out-of-order spans, noninteger offsets and supplementary characters. |
| Moderate | [Input](../../examples/cmdk/src/ProductMenu.tsx#L92) uses `maxLength={80}`. [SQL](../../examples/cmdk/demo/catalog.sql#L37) checks character count. | Browser string length and database character counts diverge for supplementary characters. Specify the production limit in code points and apply the same validation in each client. | C03 and S01 test exact limits with ASCII and emoji. |
| Moderate | [Rust driver](reference/rust-probe/src/lib.rs#L3), lines 3–12, generates invalid input by replacing exact substrings. | Reformatting the embedded JSON can remove a negative case. Freeze explicit typed inputs and confirm that each failed for the intended reason. | P05 and the conformance corpus need independent negative fixtures and a perturbation test. |

These are limitations of the existing examples. They are assigned for implementation. None has been silently marked fixed.

## Rust against the owner's skill

The reviewed source is a copy of the isolated `preview-test` experiment, including [its manifest](reference/rust-probe/Cargo.toml), [core](reference/rust-probe/src/core.rs), [library](reference/rust-probe/src/lib.rs), [binary](reference/rust-probe/src/main.rs) and [comparison script](reference/rust-probe/compare.cjs). The check uses the owner's rust-best-practices skill 1.0.0 and the [Rust API Guidelines](https://rust-lang.github.io/api-guidelines/checklist.html). It does not infer production compliance from a successful format check.

| Rule | Source observation | Verdict and next proof |
| --- | --- | --- |
| Allocation and bounds | `core.rs:2-9` declares allocation-conscious processing, borrows `&str` and rejects source above 4,096 bytes. Lines 21–34 allocate a vector, joined text and a formatted output. | Appropriate for a fixed experiment. F02 and C01 must name per-operation memory profiles and bound the production parser, recursion, output and temporary work. Measure the claimed limits. |
| Ownership and C-CALLER-CONTROL | `core.rs:29` borrows the selected column. `lib.rs:5-12` builds several owned strings for three test cases. | The copies belong to fixture generation. Keep them out of the per-preview path. No allocation-free claim is supported. |
| Errors and validation | `core.rs:5` returns `Result<String, &'static str>`. Lines 6–27 check errors in ordinary control flow. No panic-based input validation or debug-only check is present. | Partial. Replace string codes with typed errors that carry bounded context. Prove checked arithmetic, invalid JSON, duplicate keys, limits and malformed Unicode in optimized builds. |
| Public API and C-FAILURE | `lib.rs:2` exposes `pub fn run() -> String` without a public contract. The fixture collapses successful text and error names into lines. | Document bounds, allocation and failure semantics. Publish a structured result and examples. Apply C-CONV and C-STRUCT-PRIVATE to new domain types. |
| Unsafe and FFI | `core.rs:1` and `main.rs:1` forbid unsafe code. `lib.rs:19-34` confines two exported symbols to Wasm and includes safety rationales with a static OnceLock buffer. | The pointer contract is specific to fixed output. Keep production policy at the crate boundary. Review binding ownership, sizes, memory growth and copying before dynamic input. |
| Determinism and test quality | `compare.cjs:3-9` compares a native executable with a Wasm module and three expected outputs. The fixture renders column names without generating the complete migration. | Three outputs agree. There is no proof of extension compatibility, production approval digests, full SQL parity, role access or performance. |
| CI and packaging | `Cargo.toml:1-11` defines a private test crate and pins serde_json. It has no product workspace, declared MSRV or release-assertions profile. | The full [Rust quality gate](../../CONVENTIONS.md#quality-checks) remains pending. No typecheck, Clippy or release qualification ran in this planning review. |

## Review of the remaining source

The [palette](../../examples/cmdk/src/ProductMenu.tsx#L52) aborts superseded requests, checks the signal before updating state, disables local filtering and uses product IDs to distinguish duplicate titles. The highlighter creates text nodes and converts code-point offsets before slicing. The [application entry](../../examples/cmdk/src/main.tsx) handles missing credentials. The [stylesheet](../../examples/cmdk/src/style.css) includes narrow-screen rules and focus states. Test screen readers and actual keyboard focus through the final integration. A successful static build cannot establish their behavior.

The [fixture SQL](../../examples/cmdk/demo/catalog.sql#L23) enables RLS, applies a published-row policy, uses SECURITY INVOKER and scopes function execution. The fixture grants access to all columns of its own four-column table. Production needs the per-field exposure checks in P03 and Q01. The prepared package and lock are for a private example. Preserve the standalone workflow and verify redistribution rights for any new assets.

The [Studio guide](reference/studio/README.md) accompanies the [Vue component](reference/studio/Studio.vue). The component has an in-memory draft, multiple tables and a download action. Its entry, Vite configuration, CSS, package metadata and third-party notices belong to the preview. It does not contain an OAuth callback, installer or production API. The separate standalone HTML bundle is intentionally outside the source snapshot. The [skill draft](reference/skill/skills/kizunasearch/SKILL.example.md) has four linked guides. Commands describe proposed behavior. Generate the shipped skill from verified release documentation and prove public discovery independently.

The [plan utility](plan.py) verifies the queue, dependencies, ownership, instructions, checkout and model selector. Its [tests](test_plan.py) include malformed inputs and conflicting writers. The ledger is an orchestration aid. It checks a nonempty evidence reference and prerequisite closure. It cannot verify the truth of a report, establish authority to spend money or lock a working tree. A human or orchestrator must review the evidence and reserve the checkout. Job F01 will deliver a different tool for checking product changes.

## Structure against the initial plan

| Planned area | Present in this planning repository | Implementation responsibility |
| --- | --- | --- |
| Six production crates under `crates/` | No production crate exists. A private reference lives under `docs/kizunasearch/reference/rust-probe/`. | F02, C01–C05, P01–P05, L01–L06, R01–R06 and interface owners. |
| Contracts and conformance tests | The plan defines the wire contract, representative fixtures and a verification matrix. | C05, S01 and Q01 create executable product coverage. |
| Dashboard, web and agent resources | There is a Vue sample, a skill draft and engineering Markdown. | U01–U05, W01–W07 and D01–D05 build the real deployments. |
| SDKs and examples | The React cmdk example exists. It calls a sample RPC directly. | S01–S09 provide native packages and replace the default demo path. |
| Hosted and private installation | The design covers both. No credentials, infrastructure or customer migration were provisioned. | A01–A04, I01–I07 and OP04–OP07. |
| Release and hosting | No packages, published badges, signed release, committed website reports or production URLs were verified as live. | OP11–OP16. |

The separation of examples and planning files is coherent for this stage. The product tree is incomplete by design. Repeat a file-by-file review at OP12 and compare the final tree at OP13. Do not carry the prototype verdict over to those gates.

## Checks reproduced during this review

- Rustfmt passed on the archived source. The existing native and Wasm binaries returned identical bytes for a generated index, an unknown column and an invalid weight. The same three comparisons passed in Chromium. This review reused the previously built binaries.
- The cmdk and Studio Vite production builds completed. The command palette build emitted a module-directive warning. The Studio source matched the original archive. Chromium returned the expected configuration, disabled export without an audience and showed no document overflow at 390 pixels. The sample made no external requests.
- The planning checks rendered every worker brief and exercised invalid dependency, ownership, ledger, scope and repository conditions. The independent [verification matrix](verification.md) still requires real integrations.
- No product implementation job, live Supabase change, production crawl or paid inference was performed as part of this review. The earlier isolated database results remain in [the feasibility record](../../PLAN.md#what-has-been-checked).
