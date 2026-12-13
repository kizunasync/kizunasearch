# Establish a KizunaSearch workspace

[Execution index](../README.md) · [Shared instructions](../../../CONVENTIONS.md) · [Verification](../verification.md)

The first reproducible result is a versioned product fixture. A worker must be able to turn nine products into a plan without a cloud account. A separate integration run proves what the database actually returns.

Treat the packet as source material. The staging workspace can contain another project's history. Before any worker sees a prompt, bind it to an independent main checkout of `kizunasync/kizunasearch`. Preserve any existing work. Transfer only the inventory in the [handoff guide](../handoff.md). Keep plan tooling outside the future public VitePress input.

Use a Cargo workspace with the six crates named in [the product plan](../../../PLAN.md#proposed-repository-layout). Give each crate a private implementation directory and a narrow facade. Keep the CLI as the composition root for embedded Studio and stdio mode. Use npm workspaces for the dashboard, docs, JS adapter, browser tests and examples. Preserve the standalone React example until its migration. Keep the four other native build systems and Python packaging in their SDK directories. Pin tools and dependency versions in one reviewed dependency record before installation.

The first two setup steps deliberately separate the application repository from access to registries. A lockfile change belongs to the dependency owner. Feature jobs add tests in their modules. Register a new dependency only after the orchestrator has checked its purpose, compatibility, source and license.

## OP01 Bind the target and execution profile

The orchestrator owns this checkpoint. This is the first checkpoint.

1. Verify the repository owner, default branch, physical root, remote, initial status and file inventory. Reject a linked worktree or a checkout with gstack files. Transfer the reviewed packet to a fresh KizunaSearch root without overwriting local work.
2. Read applicable instructions and capture line references. Confirm the controller profile, single-run lock, project access and authorized spending before launching any inference. Provide only the approved dependency list and redacted fixtures.

**Acceptance**

- The handoff inventory reconciles byte for byte. The controller can identify the physical root, approved instructions and requested model. No installation, push or external write occurred.

## F01 Register local verification

Assign this work to `cursor-developer`. It depends on `OP01`.

**Owned paths**

`tools/verify.py`, `tests/runner/`, `tools/checks/README.md`.

1. Create the standard-library runner described in the conventions. Load one reviewed checks file by job ID, run only its allowed local argument vectors, preserve process statuses and summarize matched, failed, skipped and unhandled cases. Include a built-in self-test independent of Cargo and npm.
2. Reject unknown IDs, path escapes, unreviewed scripts, networked suites, empty selection and missing executables. Give each run a fresh output folder outside tracked source.

**Acceptance**

- Demonstrate success, zero selection, failed discovery, one failing test after a successful command, a timed-out child and an unauthorized command. A child error cannot yield a passing report.

**Verification**

```sh
python3 -B tools/verify.py --self-test
```

## F02 Scaffold the six crate boundaries

Assign this work to `cursor-developer`. It depends on `F01`.

**Owned paths**

`Cargo.toml`, `rust-toolchain.toml`, `rustfmt.toml`, `clippy.toml`, `crates/`, `tests/layout/`, `tools/checks/F02.json`.

1. Create the core, runtime, cli, api, mcp and wasm package skeletons with kizunasearch- prefixes. Add the release-assertions profile, workspace lint policy and package metadata from the approved pin sheet. Register module roots for the later owners.
2. Add a dependency-direction test and per-crate memory declarations. Keep core free of sockets, file reads, clocks and platform bindings. Mark unpublished packages private.

**Acceptance**

- Inspect manifests and source with the layout test before downloading anything. Reject a dependency from core to runtime and a missing memory declaration.

**Verification**

```sh
python3 -B tools/verify.py F02
```

## F03 Set up the web and SDK workspaces

Assign this work to `cursor-developer`. It depends on `F01`.

**Owned paths**

`package.json`, `.gitignore`, `.editorconfig`, `.npmrc`, `dashboard/package.json`, `docs/package.json`, `sdks/`, `examples/playground/package.json`, `packages/cli/package.json`, `tests/browser/package.json`, `tests/layout-web/`, `tools/checks/F03.json`.

1. Create the private root workspaces and each package manifest. Keep examples/cmdk on its own lock until the adapter switch. Add version pins for the native SDK tools and the browser runner. Set release names as provisional until availability is verified.
2. Add narrow test, format and static-build scripts. Exclude build output, local credentials, recordings and generated customer migrations. Keep public docs sources distinct from internal planning records.

**Acceptance**

- The manifest check finds every planned SDK, no duplicate package names and no accidental public package. A tarball allowlist excludes management code from the browser adapter.

**Verification**

```sh
python3 -B tools/verify.py F03
```

## OP02 Freeze tools and dependency locks

The orchestrator owns this checkpoint. It depends on `F02`, `F03`.

1. Review the registry source, version, integrity, license and active maintenance of each dependency against the agreed pin sheet. Resolve only approved dependencies. Capture tool versions and lockfiles in the target. Prepare offline caches for workers.
2. Keep all shared lockfiles and generated registries under one integration owner. Make subsequent dependency additions separate recorded changes. Refuse ambient secrets and unreviewed install hooks.

**Acceptance**

- A second installation from the frozen locks has no source diff. The offline native and browser test runners start and find their sentinel tests. Report unavailable OS lanes individually.

## F04 Preserve a deterministic catalog and role oracle

Assign this work to `cursor-developer`. It depends on `F01`.

**Owned paths**

`tests/fixtures/catalog/`, `tests/fixtures/access/`, `tests/conformance/oracle/`, `tools/checks/F04.json`.

1. Retain the original nine IDs and published flags in examples/cmdk/demo/catalog.sql. Add a separate enriched fixture with description, integer price in minor currency units, image URL, restricted cost, nullable values and two tenants. Keep private sentinels unique.
2. Record expected row sets by audience independently of generated SQL. Include a settings file matching the products example and a name-only compatibility fixture. Exercise regenerated distribution checksums.

**Acceptance**

- Anonymous browse yields eight original rows. IDs 2 and 8 remain distinct. Only IDs 1, 2, 3 and 8 match the corrected headphone query in the original data. A hidden term never changes a public total.

**Verification**

```sh
python3 -B tools/verify.py F04
```

## F05 Build the isolated integration harness

Assign this work to `cursor-developer`. It depends on `OP02`, `F04`.

**Owned paths**

`tests/harness/`, `tests/fixtures/platforms/`, `tests/integration/README.md`, `tools/checks/F05.json`.

1. Write a fixture launcher for a fresh ephemeral Postgres and PostgREST pair. Base the harness on the cmdk launcher with loopback-only ports, generated credentials, a startup deadline and an ownership manifest. Add offline simulation of lifecycle states.
2. Separate read-only plans from applied integration tests. Put real fixture provisioning and migrations behind the operator lane. Record extension schema, actual versions, role, active settings and database plan output.

**Acceptance**

- Simulate startup failure, interruption and the second run arriving while the first is active. A runner with a mismatched owner refuses cleanup. The local check uses fakes and cannot target a configured customer database.

**Verification**

```sh
python3 -B tools/verify.py F05
```
