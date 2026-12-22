# Test the installed clients

These tests exercise the search functions that the CLI generates. They start disposable Supabase Postgres and PostgREST containers on the loopback interface. The tests use synthetic tables, short-lived test identities and a private row in each data set. They do not need a Supabase account.

## Build the candidate

Start at the repository root with Node.js 24, npm, Docker, Rust with `wasm32-unknown-unknown`, zip and unzip. Follow the [contributor guide](../../docs/site/contributing/development.md) to install the dependencies and build the CLI, demo and Studio. Keep the work directory private. The setup command refuses an existing nonempty directory that lacks the fixture marker.

```sh
export KS_WORK="$(mktemp -d)"
npm --prefix packages/cli run build
node tests/acceptance/setup.mjs javascript
node tests/acceptance/run.mjs cli javascript typescript
node tests/acceptance/comparison.mjs
```

The installer packs the CLI and its client export using npm. The TypeScript runner imports the published entry point with Node’s native type stripping. The tests send the real client requests through a loopback recorder to PostgREST. The recorder compares the arguments, status and response with a direct call and an independent expectation for that case. Its output contains only synthetic data.

Run `node --test tests/conformance/tuning.mjs` to check the customizable matcher against Typesense 30.2 and exercise field overrides, invalid settings, role visibility and pagination.

The comparison test checks 27 queries against the same 128 visible products. It compares English Supabase web search with the SDK, both with and without partial words. It checks the recorded IDs and highlights for indexed search. For custom matching, it checks the total, first result and highlights for all four combinations of Full tolerance and partial words. It verifies 14 pairs of settings against the packaged SDK, direct RPC and first page. It also checks that Fill with `headphones speaker` finds the same products as English web search with `headphones OR speaker` in this catalog. Other checks cover PostgreSQL’s prefix operator and a private row that must stay hidden.

## Replay a Typesense migration

The Typesense suite runs against Typesense 30.2 and generated KizunaSearch functions through PostgREST. After building the CLI, run it from the repository root. Docker starts both engines on loopback using synthetic records. The website verification and npm release workflows also run this suite.

```sh
node --test tests/conformance/typesense.mjs
```

The fixture checks when the company list, palette and picker can match a PEC address, how the invoice store and palette search `fatture`, and which company identifiers the monitoring picker uses. It compares the accountant’s three-collection key with database row policies, including records assigned to another user. It also checks sorting, pagination, groups, facets, exact and range filters, typo settings and highlights. The name and company cases replay searches such as `acme s.r.l.`, `ada bianchi sart`, `livia moran sart` and `rossi`.

Each comparison asserts explicit expected results for both engines. The fixture uses separate company projections for caller-specific field lists and equality predicates for its closed set of invoice statuses. Cases with different results record the differences in field selection, overdue exclusions, query operators, earlier-word prefixes and tied ordering. The fixture also checks the 16-column limit. The test uses the [search parameter definitions](https://typesense.org/docs/30.2/api/search.html) and [scoped key behavior](https://typesense.org/docs/30.2/api/api-keys.html) from the pinned Typesense version.

## Add more languages

The setup and test commands take one or more runner names. Omitting them selects every language. Python and its asynchronous client share one installation. The CLI, JavaScript and TypeScript share the npm installation.

| Runners | Local test environment | What the consumer exercises |
| --- | --- | --- |
| `cli` | Node 24 or 26 | The installed `search` command, including `--options`, `--field` and `--page` |
| `javascript`, `typescript` | Node 24 or 26, supabase-js 2.120.1 | The npm export, table selection, parameters and response shape |
| `python`, `python-async` | Python 3.11 or later with `supabase==2.34.3` | Both sync and async transports, plus the product example |
| `dart` | Dart 3.14, Supabase 2.16.6 | The Dart adapter and Supabase client that Flutter uses |
| `csharp` | .NET 8 SDK, Supabase 8.19.0 | The .NET client and typed product example |
| `kotlin` | JDK 21, Gradle 9.8.1, Kotlin 2.5.0 | A separate JVM application consuming the Maven artifact and README examples |
| `swift` | macOS, Swift 6.4 | Swift Package Manager, the SwiftUI view and both README examples |

Set `GRADLE_BIN` to the executable if Gradle is outside `PATH`. Use an isolated Python environment. Install Docker’s images before working offline.

```sh
python3 -m pip install 'supabase==2.34.3'
node tests/acceptance/setup.mjs python dart csharp swift kotlin
node tests/acceptance/run.mjs
```

Each runner sends all 17 matching settings and per-field overrides to a v6 function. The tests check which rows match, adjacent highlights, `missing` terms, the cutoff for two edits and invalid settings. The cases also cover all 16 column types, exact decimals, missing letters, split words, Unicode, empty terms, field selections, comparisons, weights, proximity, row policies, filters, facets, groups, cursors, locations, embeddings and error paths. A client-side rejection must stop before an HTTP request. A database rejection must reach the caller as an error. Each test run writes a fresh evidence folder under `KS_WORK`.

## Run the application examples in Chromium

Set `CHROMIUM` to the executable for a Chromium browser. The browser test bundles the source files in `examples/platforms` and the SDK and Supabase tabs from the guide generator. It injects a single unavailable response to exercise each screen’s retry action. Successful responses come from the disposable database. Expo runs through React Native Web. Use a device build to check platform keyboards, focus and layout.

```sh
npm --prefix tests/browser ci --ignore-scripts
node tests/browser/apps.mjs
```

For the page tests, start the database preview on port 64420 in a second terminal and run `node tests/browser/site.mjs`. Analytics requests stay inside the browser test. The browser checks the consent flow, system appearance, keyboard navigation, the documentation index, the command palette, the map and the Studio column picker.

## Verify the public release

Use a fresh work directory after publishing. The registry path resolves the npm version in the CLI manifest, the Swift tag pinned in `sdks/swift/README.md` and the Maven coordinate in `sdks/kotlin/build.gradle`. A missing version fails the run.

```sh
export KS_WORK="$(mktemp -d)"
node tests/acceptance/setup.mjs --registry javascript swift kotlin
node tests/acceptance/run.mjs --registry cli javascript typescript swift kotlin
node tests/browser/apps.mjs
```

Build the Kotlin publication with `gradle -p sdks/kotlin publishLibraryPublicationToStagingRepository`. Set `KIZUNASEARCH_SIGNING_KEY` to the approved public fingerprint and run `node scripts/maven-bundle.mjs`. The script verifies the license, Gradle metadata, checksums and five detached signatures. It writes the Central bundle to a new directory under `artifacts`. Submit that bundle through the Smart Squad account in the [Central Publisher Portal](https://central.sonatype.com/publishing/deployments).
