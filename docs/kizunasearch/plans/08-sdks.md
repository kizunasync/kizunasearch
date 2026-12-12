# Ship native Supabase client adapters

[Execution index](../README.md) · [Shared instructions](../../../CONVENTIONS.md) · [Verification](../verification.md)

Applications keep their existing Supabase client. The adapter validates a request, calls the page RPC and maps results to the platform. The application keeps control of authentication and cancellation. There is no Rust runtime in an app that only searches.

Use one corpus of request and response bytes, visible IDs, Unicode spans and typed errors. Each language gets a native package, a minimal consumer, a runnable example and method references. Verify the supported Supabase client version and its actual cancellation capabilities before binding each job. An unavailable native toolchain leaves that platform unverified.

Use one network call for a lexical query. A server-side query encoder is optional and separate. All filter builder methods accumulate a typed request before sending it. A native client may still call the row function directly. Explain the difference between that example and filters applied to the full eligible set.

## S01 Build the cross-language test corpus

Assign this work to `cursor-developer`. It depends on `C05`, `L05`.

**Owned paths**

`tests/conformance/sdks/`, `contracts/fixtures/clients/`, `tools/checks/S01.json`, `docs/content/features/S01.md`.

1. Freeze raw payloads and expected decode results for the product and place examples. Include decimal prices, 64-bit IDs beyond JavaScript precision represented as strings, UUID keys, absent versus null values and unknown optional fields.
2. Create a transport recorder that captures only method, relative path, body and role class. Compare canonical request data and code-point substrings. Include delayed and reordered replies.

**Acceptance**

- Detect a duplicate request, an outer PostgREST filter on a paged RPC, a leaked installer token, a stale response and an incorrectly sliced emoji. The direct baseline remains independently testable.

**Verification**

```sh
python3 -B tools/verify.py S01
```

## S02 Extend supabase-js with a typed search builder

Assign this work to `cursor-developer`. It depends on `S01`.

**Owned paths**

`sdks/typescript/src/`, `sdks/typescript/test/`, `sdks/typescript/README.md`, `tools/checks/S02.json`, `docs/content/features/S02.md`.

1. Implement withSearch(client), from(index), search(text, options), eq, in, range filters, facets, order, limit, after and abortSignal. Make the builder immutable and execute once when awaited. Derive fields from generated declarations while keeping a runtime guard.
2. Call the page function through the supplied client. Preserve refreshed sessions, the data and error convention and cancellation. Keep direct RPC examples. Render highlight text through a code-point mapping without interpolating HTML.

**Acceptance**

- Run every shared fixture using the real client with a controlled transport. Fork a builder into two filters. Assert one request each, unchanged original state, token refresh, one cancellation and exact Unicode slices.

**Verification**

```sh
python3 -B tools/verify.py S02
```

## S03 Generate client descriptors from reviewed plans

Assign this work to `cursor-developer`. It depends on `S02`, `P04`.

**Owned paths**

`tools/clientgen/`, `contracts/bindings/`, `tests/conformance/generators/`, `tools/checks/S03.json`, `docs/content/features/S03.md`.

1. Emit a release-stamped index descriptor from the applied projection. Include search name, RPC identifiers, public field names, value types, filter capabilities and optional features. Generate TypeScript declarations and stable JSON for other SDKs.
2. Keep credentials, private metadata, predicates and unselected names out of exported files. Make generation explicit and refuse stale or unavailable revisions. Add a compatibility diff for a removed public field.

**Acceptance**

- Two generations match. A hidden cost field never appears. A renamed key, case collision, changed optionality or a schema version mismatch fails before overwriting a consumer artifact.

**Verification**

```sh
python3 -B tools/verify.py S03
```

## S04 Provide Python sync and async clients

Assign this work to `cursor-developer`. It depends on `S01`.

**Owned paths**

`sdks/python/src/`, `sdks/python/tests/`, `sdks/python/README.md`, `tools/checks/S04.json`, `docs/content/features/S04.md`.

1. Wrap existing synchronous and asynchronous Supabase clients. Expose typed request builders, a result object and structured exceptions preserving stable error codes. Keep the event loop unblocked and release request resources on cancellation.
2. Use Python code-point slicing, preserve integer accuracy and accept optional vector inputs through the shared schema. Supply examples for both client variants.

**Acceptance**

- Run the shared corpus on both clients. Compare raw bodies, empty facets, timeout and authentication failures. A cancelled coroutine must not emit a late success or retry a write.

**Verification**

```sh
python3 -B tools/verify.py S04
```

## S05 Provide Dart and Flutter integration

Assign this work to `cursor-developer`. It depends on `S01`.

**Owned paths**

`sdks/dart/lib/`, `sdks/dart/test/`, `sdks/dart/README.md`, `tools/checks/S05.json`, `docs/content/features/S05.md`.

1. Add a namespaced search facade over the current Supabase client. Implement immutable options, typed decoding and rune-to-string offsets. Offer a query generation guard for UIs where transport abort is unsupported.
2. Include a widget example for a debounced search and empty state. Keep database access inside the supplied session.

**Acceptance**

- Exercise supplementary characters, combining sequences, two out-of-order Futures, empty results and sign-out between queries. Replaying all fixture bodies yields the same IDs as JavaScript.

**Verification**

```sh
python3 -B tools/verify.py S05
```

## S06 Provide Swift integration

Assign this work to `cursor-developer`. It depends on `S01`.

**Owned paths**

`sdks/swift/Sources/`, `sdks/swift/Tests/`, `sdks/swift/README.md`, `tools/checks/S06.json`, `docs/content/features/S06.md`.

1. Use an async throwing wrapper with Codable wire types and an injected Supabase client. Honor Task cancellation. Convert scalar offsets to safe String indices and expose an explicit plain-text fallback when a grapheme would split.
2. Supply a SwiftUI search example and document the actor boundary. Do not share mutable request builders across tasks.

**Acceptance**

- Test composed and decomposed accents, a family emoji, numeric identifiers, malformed spans and rapid task replacement. A cancelled request cannot update visible rows.

**Verification**

```sh
python3 -B tools/verify.py S06
```

## S07 Provide Kotlin integration

Assign this work to `cursor-developer`. It depends on `S01`.

**Owned paths**

`sdks/kotlin/src/`, `sdks/kotlin/README.md`, `tools/checks/S07.json`, `docs/content/features/S07.md`.

1. Build a suspending API over the Supabase client with explicit serialized names, immutable filters and typed errors. Preserve coroutine cancellation. Convert code points to UTF-16 offsets before producing display spans.
2. Add an Android example with lifecycle-aware state and a transport seam for the multiplatform fixtures.

**Acceptance**

- Verify a cancelled coroutine is not converted into a provider failure. Check long identifiers, nulls, the shared ranking, supplementary characters and session change between two calls.

**Verification**

```sh
python3 -B tools/verify.py S07
```

## S08 Provide C# integration

Assign this work to `cursor-developer`. It depends on `S01`.

**Owned paths**

`sdks/csharp/src/`, `sdks/csharp/tests/`, `sdks/csharp/README.md`, `tools/checks/S08.json`, `docs/content/features/S08.md`.

1. Implement a Task-based facade with explicit JSON property mapping. Use the caller's Supabase session, cancellation tokens where supported and a stale-result guard otherwise. Convert scalar offsets with Rune traversal.
2. Publish a minimal console example and show typed errors for authorization, unknown capability and invalid cursors.

**Acceptance**

- Run the wire corpus with an injected HTTP handler. Preserve large integer keys, decimal values, ordered tied hits, null handling and surrogate pairs. Verify the package never caches a sign-in token.

**Verification**

```sh
python3 -B tools/verify.py S08
```

## S09 Move cmdk to the public adapter

Assign this work to `cursor-developer`. It depends on `S02`, `S03`, `OP03`.

**Owned paths**

`examples/cmdk/src/`, `examples/cmdk/demo/`, `examples/cmdk/README.md`, `examples/cmdk/package.json`, `tests/browser/cmdk/`, `tools/checks/S09.json`, `docs/content/features/S09.md`.

1. Replace the default productSearch path with the tested adapter and generated fixture. Keep the direct RPC as a separate, labeled example. Preserve shouldFilter=false, per-ID command values, keyboard shortcuts and stale-result cancellation.
2. Retain the standalone consumer workflow and avoid development credentials. Keep the generated migration separate from demo-only role creation. Coordinate the standalone lockfile update with the dependency owner before running the installed consumer.

**Acceptance**

- Check four corrected hits, the two Studio products, no prototype, empty browse, a failed query with retry, Escape returning focus, selection by keyboard and touch, and the delayed earlier response.

**Verification**

```sh
python3 -B tools/verify.py S09
```
