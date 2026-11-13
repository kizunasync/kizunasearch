# Build the lexical search engine in Postgres

[Execution index](../README.md) · [Shared instructions](../../../CONVENTIONS.md) · [Verification](../verification.md)

A successful search returns the records a caller can see, the text that matched, and a reproducible order. Correctness starts with role-specific plans. An owner query using an index says little about the plan PostgreSQL will use under row-level security. Use [the catalog evidence](../../../PLAN.md#supabase-clients-and-permissions) and compare with a visibility oracle that does not call the generated function.

For the first release, generate an index over the direct column or an ordered array of the selected text columns. Keep the indexed expression identical to the query expression. Test nulls independently. Use a separate browse branch for empty input. PGroonga can give zero scores on a sequential scan. A diagnostic must report the actual scan and the role before changing a tokenizer or a weight.

The baseline lexical order compares match class, ordered term proximity within one field, weighted score and stable primary key. Compute facets over all eligible matches before grouping and page slicing. Never infer that a SQL predicate executes first from its textual position. Prove visibility through the returned results, the available privileges and tests that mutate forbidden rows.

## L01 Generate text indexes and a common eligible relation

Assign this work to `cursor-developer`. It depends on `P03`, `C03`.

**Owned paths**

`crates/kizunasearch-core/src/sql/lexical/`, `tests/sql/lexical/`, `tools/checks/L01.json`, `docs/content/features/L01.md`.

1. Generate PGroonga DDL for one field and multi-field arrays in stable field order. Use qualified operator and function names from the extension snapshot. Compile the publication rule and permitted request predicates into one reusable relation.
2. Build separate nonempty and browse branches. Escape literal search input at the query-language boundary. Use an explicit prefix only for the final unfinished token. Preserve original text for output.

**Acceptance**

- Snapshot the source and query expression together. Cover blank input, null description, literal punctuation, two identical column names across schemas and a disallowed projection. Missing PGroonga blocks planning with a remedy.

**Verification**

```sh
python3 -B tools/verify.py L01
```

## L02 Rank exact, nearby and corrected words

Assign this work to `cursor-developer`. It depends on `L01`.

**Owned paths**

`crates/kizunasearch-core/src/sql/rank/`, `tests/sql/rank/`, `tools/checks/L02.json`, `docs/content/features/L02.md`.

1. Build strict, prefix and bounded fuzzy candidate clauses. Combine candidates by key, retaining the strongest evidence for each token. Use field weights from the resolved configuration. Never apply typo correction to identifiers.
2. Compute the rank tuple in the contract. Measure ordered positions inside one field. Use a deterministic fallback when positions are unavailable and set the response flag. Bound expansion counts before executing a query.

**Acceptance**

- Exact title beats fuzzy title. Nearby ordered words win a proximity tie. A match in name outweighs the same match in description. A token in the next field cannot satisfy phrase proximity. Short IDs remain exact.

**Verification**

```sh
python3 -B tools/verify.py L02
```

## L03 Recover original highlight ranges

Assign this work to `cursor-developer`. It depends on `L02`.

**Owned paths**

`crates/kizunasearch-core/src/sql/highlight/`, `tests/sql/highlight/`, `tools/checks/L03.json`, `docs/content/features/L03.md`.

1. Resolve actual matched surface words inside authorized hits, including corrected terms. Pass those spans or matched tokens to the character-position helper. Convert offset and length into zero-based half-open ranges of original code points.
2. Highlight only the matching prefix for a strict prefix. Sort and coalesce overlaps, preserving separated matches. Keep markup out of the result. If a span cannot be proved, return empty spans and a diagnostic instead of guessing.

**Acceptance**

- Check Headphones for headpones, both spans for wirless headph, transpositions, repeated terms, multiple spaces, tabs, punctuation, decomposed accents, joined emoji and Japanese. Reject out-of-bounds offsets and compare substrings, not lengths alone.

**Verification**

```sh
python3 -B tools/verify.py L03
```

## L04 Calculate filters, facets, groups and page cursors

Assign this work to `cursor-developer`. It depends on `L02`, `C05`.

**Owned paths**

`crates/kizunasearch-core/src/sql/page/`, `tests/sql/page/`, `tools/checks/L04.json`, `docs/content/features/L04.md`.

1. Compile equality, membership and bounded ranges from typed, allowlisted fields. Apply them before facet aggregation. Count distinct row keys and sort equal buckets deterministically. Define group representatives from the full authorized result.
2. Implement stable seek pagination on the complete sort tuple with explicit nulls last. Validate cursor structure, revision, sort and request fingerprint. Reapply access checks on every page. Reject unbounded page sizes.

**Acceptance**

- Prove that a match outside the first page survives filtering. Verify zero hits, duplicate product names, numeric zero, null bucket, two equal prices on a page boundary, revoked visibility and a cursor from another query.

**Verification**

```sh
python3 -B tools/verify.py L04
```

## L05 Expose both SQL functions through the planner

Assign this work to `cursor-developer`. It depends on `L03`, `L04`, `P04`.

**Owned paths**

`crates/kizunasearch-core/src/sql/rpc/`, `crates/kizunasearch-core/src/compose.rs`, `tests/sql/rpc/`, `tests/golden/products/`, `tools/checks/L05.json`, `docs/content/features/L05.md`.

1. Implement the direct search_products row function and the versioned search_products_page_v1 envelope. Generate both from one resolved SearchSpec. Register the fragments in compose.rs and render the product migration, diff and grants.
2. Bound direct rows inside the function. Keep the direct compatibility columns used by cmdk. Provide visible facets and count scope through the page RPC even on a miss. Exclude all unselected columns from every shape.

**Acceptance**

- Compare the direct and paged first hits under equal requests. Verify no overloading, no double limit, no ambiguous columns and no owner bypass. A second generation reproduces the same migration bytes.

**Verification**

```sh
python3 -B tools/verify.py L05
```

## L06 Add explicit relaxation and language controls

Assign this work to `cursor-developer`. It depends on `L05`.

**Owned paths**

`crates/kizunasearch-core/src/sql/relax/`, `crates/kizunasearch-core/src/compose.rs`, `tests/sql/relax/`, `tools/checks/L06.json`, `docs/content/features/L06.md`.

1. Implement opt-in synonym sets, split or join on strict miss, and a last-resort optional token drop. Validate the language profile against available tokenizers. Cap expansions and detect cycles. Report matched and relaxed tokens in the page envelope.
2. Apply each expansion to the same eligible relation. Keep configured filters, audience, geography and sort fixed. Refuse an unsupported profile without silently changing language behavior.

**Acceptance**

- Test running shoes against runningshoes, basket ball against basketball, a cyclic synonym, quoted names and a filtered no-hit result. A relaxed result cannot reintroduce an unpublished row. Capture unsupported language outcomes explicitly.

**Verification**

```sh
python3 -B tools/verify.py L06
```

## OP03 Prove the first generated search

The orchestrator owns this checkpoint. It depends on `L05`, `F05`.

1. Run a reviewed fixture build on a new disposable instance. Use the generated migration without hand edits. Test through actual PostgREST sessions for anonymous, two signed-in tenants and a role without function execution. Capture plans for those roles and the owner.
2. Compare both RPCs against the original nine-row case and enriched catalog. Make fixture-only changes to publication and visible text. Record the first query after commit. Preserve the old handwritten example for comparison.

**Acceptance**

- The catalog oracle agrees for all roles. The four corrected matches and two duplicate titles survive. No restricted name, facet or snippet leaks. The app plan actually uses PGroonga for the selective search and produces meaningful scores. Report schema-cache delay separately.
