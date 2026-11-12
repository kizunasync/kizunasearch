# KizunaSearch conventions

KizunaSearch installs search inside a customer's online Supabase Postgres database. An app keeps its existing Supabase session. A successful installation must still work after the installer disconnects.

These rules apply to KizunaSearch source and its [execution plan](docs/kizunasearch/README.md). The current [product plan](PLAN.md) defines what people should be able to do. A feature remains proposed until its tests and release evidence exist. Record any change to a contract, package boundary or access model before implementation.

## Source ownership

The [local review](docs/kizunasearch/local-review.md) records the current boundaries. The [proposed repository layout](PLAN.md#proposed-repository-layout) describes the longer-term split. Follow the active modules when making a change.

- Keep typed validation, projections and configuration comparisons in `crates/kizunasearch-core`. The native executable and `crates/kizunasearch-wasm` call the same library. Keep transport and database access outside both crates.
- Keep the SQL generator in `packages/cli/planner.mjs` and its feature modules. The CLI, HTTP and MCP adapters share this generator. The website build copies the generator and its Wasm dependency into the editor. Change the source and verify the copies with a production build.
- The unscoped `kizunasearch` package contains the CLI, the JavaScript entry point, TypeScript declarations and the offline Studio manual. Keep the app entry point independent of the planner and administrative credentials. Maintain language adapters and tests under `sdks/`. Preserve the app’s authenticated Supabase session.
- The public site and the CLI render the same Vue editor from `docs/.vitepress/theme/Studio.vue`. Put guides in `docs/site/`, examples in `examples/` and the installable skill in `skills/kizunasearch/`. Regenerate its references from the manual. Exclude the internal engineering plans in `docs/kizunasearch/` from the site and packages.
- Keep conformance cases under `tests/conformance/`. Test the actual public path against an independent oracle. Update the matching reference and recovery example with the feature.
- One person or worker owns each file during a change. Serialize modifications to lockfiles, manifests, shared module roots, release metadata and generated registries. Edit a generator first, regenerate in isolation, then compare output. Never edit an artifact to silence a mismatch.

## Working agreement

Use English for source, interfaces, tests and documentation. Describe the reason for a surprising constraint in a comment. Avoid comments that repeat the code. Use standard Rust documentation for public contracts and `// MARK:` for useful section boundaries. Link a committed TODO to a real issue or leave it out.

Read applicable project instructions before editing. Inspect the current status, diff, untracked files and modification times. If another edit touches your assigned paths, preserve it and report the overlap. Work in an ordinary checkout. Never mix unrelated repository history into a KizunaSearch change.

Do not run typechecks or equivalent commands under the current instruction. Do not reset a database, rerun migrations on existing data, delete policies, remove user data or perform destructive Git operations without prior explicit authorization for the exact action. Keep production changes, publication and paid calls under the owner's control. Never print secrets or include customer records in fixtures.

## Rust review standard

Apply the owner's `rust-best-practices` skill, version 1.0.0 at planning time. Start with the [Rust Style Guide](https://doc.rust-lang.org/stable/style-guide/) and [API Guidelines checklist](https://rust-lang.github.io/api-guidelines/checklist.html). Apply the skill's stricter rules for memory, validation, safety and CI. Document an approved exception in a decision record with scope, rationale and tests.

| Boundary | Memory contract and review |
| --- | --- |
| Core and SQL generator | Declare allocation-conscious parsing and rendering. Bound source bytes, tree depth, objects, expansions, rows of metadata and emitted bytes. Return a typed capacity error before growing past a limit. Keep error variants small and format context at the edge. |
| Runtime | Use allocation-conscious I/O. Bound connection pools, in-flight requests, queue depth, batch size, retries, backoff and shutdown. Define what happens after cancellation at each durable boundary. |
| CLI, API and MCP | Bound input frames, JSON nesting, progress buffers and serialized results. Stream large exports through a bounded writer. Keep presentation and provider messages out of typed core errors. |
| Wasm | Count input, output, scratch and bridge copies. Validate lengths before converting to platform sizes. Keep each preview isolated from earlier drafts and surface allocation pressure explicitly. |

Document a memory profile per crate and performance-sensitive operation. Borrow text, slices and paths when ownership stays with the caller. Pass small Copy values by value when appropriate. Review every clone and shared handle for a real lifetime or ownership need. Never use a fixed byte cutoff for all platforms. For any later allocation-free claim, document initialization, buffers and overflow behavior. Measure steady-state success and error paths with isolated allocation tests. [Core without std](https://doc.rust-lang.org/stable/std/attribute.no_std.html) and [alloc](https://doc.rust-lang.org/stable/alloc/) describe different capabilities.

Use domain newtypes for project references, index names, revisions, digests and coordinate units. Keep fields private unless public mutation is part of the contract (C-STRUCT-PRIVATE). Use `as_`, `to_` and `into_` for borrowed, converted and consuming operations (C-CONV). Prefer returned values for general APIs and caller-owned buffers when promised (C-NO-OUT, C-CALLER-CONTROL). Do not combine Copy and Iterator on one type.

Return `Result` for recoverable failure and `Option` for absence. Prefer thiserror for libraries and reserve anyhow for application boundaries. Avoid production unwrap, expect and input-driven panics. Use checked arithmetic and fallible conversions before slicing or allocating. Validate untrusted data in every build. [debug_assert!](https://doc.rust-lang.org/std/macro.debug_assert.html) checks an invariant already established elsewhere. It must have no required side effects.

Use `#![forbid(unsafe_code)]` wherever feasible and required by the skill. A necessary exception belongs in an isolated reviewed boundary. Document the invariant of each unsafe block with `SAFETY:`. Require a written argument for unsafe Send or Sync, thread access, pointer provenance, allocation ownership and release order. Never make a debug assertion the only safety condition.

Document public errors, bounds, memory, determinism, failures, panics and safety as applicable (C-FAILURE). Include a runnable example and feature requirements. Test malformed input, zero, capacity, capacity plus one, reordered inputs, repeated calls and release behavior. Compare native and Wasm bytes against a reference implementation. Record the compiler, declared MSRV, operating system, enabled features and lockfile used.

## Quality checks

Use rustfmt, the reviewed [Clippy configuration](https://doc.rust-lang.org/nightly/clippy/configuration.html) and [Cargo profiles](https://doc.rust-lang.org/cargo/reference/profiles.html). Prefer local, justified lint expectations. The Rust CI baseline below comes from the owner’s skill. Run only the checks permitted in the current workspace. This list grants no permission to bypass the current restriction on typechecking. Mark unavailable lanes pending.

```sh
cargo fmt --all -- --check
cargo clippy --workspace --all-targets --all-features --locked -- -D warnings
cargo test --workspace --locked
cargo test --workspace --doc --locked
cargo test --workspace --profile release-assertions --locked
cargo test --workspace --release --locked
```

Define the optimized release-assertions profile with debug assertions enabled. Compare it with ordinary release behavior. If mutually exclusive features make the all-features lane invalid, publish and exercise the explicit matrix. Review dependencies, licenses, advisory findings, version floors and MSRV. Use isolated allocation measurements where the API promises them. Record checks that could not run. A source-only review cannot substitute for passing CI.

## Worker verification contract

Job F01 introduces `tools/verify.py` in the product checkout. Each later worker owns a checks file with its job ID, expected nonempty cases and exact argument lists. Use direct local executables, never shell-evaluated strings. The runner accepts only pre-reviewed commands, bounds duration and output, resolves paths inside the checkout and refuses an unknown tool or a forbidden action. Test fixtures must stay in their own temporary roots, including resolved symlinks. Record the complete failure output privately with synthetic inputs.

Test application behavior with native tools. Use focused Rust tests for generator contracts, Node tests or Vitest for browser code, native SDK test runners for their adapters and Playwright for browser journeys. Use fixture transports for agent development. The controller must independently run the stated checks after inspecting their definitions. An operator performs authorized integration work separately. Missing tests, a module load error or a skipped required lane cannot produce a passing result.

## Database and user interfaces

A plan digest identifies an exact change. It grants no authority. Require explicit target selection and actor permission. Keep setup credentials separate from the search session. Compile identifiers against the catalog, bind user values and enforce field allowlists. Use invoker functions, trusted schemas and narrowly scoped grants. Check exposure through matching, sorting, highlights, facets and embeddings. Never weaken RLS to improve a query plan.

Use accessible names, visible keyboard focus, native controls and meaningful empty, pending, denied, retry and offline states. Keep the selected target and role visible during review. Text comes from the approved contract. Treat returned values as data. Render ranges with text nodes, preserve stable keys and ignore superseded responses.

## Commits

Only commit when explicitly requested. Follow the author's short English Conventional Commits style. Use a lowercase imperative subject with an optional scope, no body, trailers or co-author lines. Review the entire staged diff, including new files, and verify author and committer locally. Preserve real dates and repository history. If the product has a changelog, add one concise past-tense entry under Unreleased before committing. A local commit never authorizes a push.
