# Connect Supabase Cloud and self-hosted projects

[Execution index](../README.md) · [Shared instructions](../../../CONVENTIONS.md) · [Verification](../verification.md)

The hosted setup path starts on the KizunaSearch site. A future Supabase partner installation can provide a verified target hint. Neither a project reference nor a signed launch grants permission to change a database. Use the consented project set and current permissions on every operation.

Keep tenant membership, connection ownership, project binding and OAuth grants in a private management store. Store an opaque handle to each encrypted credential. Do not store customer rows there. Project inspection requires administrative rights. A test search needs a separate application token or a deliberately chosen anonymous role. An editor with read access can export a draft and cannot apply it.

The [partner integration guide](https://supabase.com/docs/guides/integrations/partner-integration-guide) describes signed redirects. Check [scoped access availability](https://supabase.com/docs/guides/integrations/build-a-supabase-oauth-integration/test-scoped-access) per app. Validate the exact capabilities of the granted token against the [migration endpoint](https://supabase.com/docs/reference/api/v1-apply-a-migration). If access is unavailable, leave the route disabled and preserve migration export and the private installer.

## A01 Isolate connection identities and storage

Assign this work to `cursor-developer`. It depends on `C04`, `R01`.

**Owned paths**

`crates/kizunasearch-runtime/src/connections/`, `tests/access/profiles/`, `tools/checks/A01.json`, `docs/content/features/A01.md`.

1. Implement distinct Cloud, self-hosted and export profiles. Resolve a profile to its immutable target, credential handle and allowed actions. For local profiles use an OS credential store or a reference to an operator-supplied secret. Support preauthorized CI handles without printing values.
2. Bind hosted records to a tenant and actor. Use an approved encrypted store with key version and expiry. Reject a project URL supplied as an unrestricted backend destination. Keep private routes inside the caller network.

**Acceptance**

- An account with the same project display name in another organization has no access. Verify wrong project, read-only, expired, missing and revoked profiles. Capture redacted errors with synthetic credential canaries.

**Verification**

```sh
python3 -B tools/verify.py A01
```

## A02 Authorize Cloud connections

Assign this work to `cursor-developer`. It depends on `A01`.

**Owned paths**

`crates/kizunasearch-api/src/oauth/`, `tests/access/oauth/`, `tools/checks/A02.json`, `docs/content/features/A02.md`.

1. Implement a server-side authorization code flow with single-use state, an exact redirect allowlist, an expiring session and provider-supported PKCE. Reconcile the returned project set before selecting the target. Request the smallest supported app scope and show actual breadth.
2. Serialize refresh and preserve rotated credentials atomically. Revoke or erase local access on disconnect. Handle a callback after an expired draft without reconstructing permissions from browser state.

**Acceptance**

- Replay the callback, alter the selected project, simulate a cancelled consent, two refreshes, expiry and lost membership. Verify replay cannot create a second binding and no browser response includes provider secrets.

**Verification**

```sh
python3 -B tools/verify.py A02
```

## A03 Validate the partner handoff

Assign this work to `cursor-developer`. It depends on `A02`.

**Owned paths**

`crates/kizunasearch-api/src/partner/`, `tests/access/partner/`, `tools/checks/A03.json`, `docs/content/features/A03.md`.

1. Add a feature-gated endpoint for the documented signed installation request. Validate the expected signing algorithm, issuer, audience and lifetime against trusted configuration. Turn the verified request into a short-lived, single-use redirect record.
2. Start the existing consent flow from that record. Match organization and project against the final grant. Reject expired, altered, replayed or unsigned launches. Leave the ordinary site route usable without partner approval.

**Acceptance**

- Use offline signed fixtures, expired and wrong-audience controls, mismatched project selection and a rotated key. A valid redirect by itself grants no read or write access.

**Verification**

```sh
python3 -B tools/verify.py A03
```

## A04 Connect the migration and SQL transports

Assign this work to `cursor-developer`. It depends on `R03`, `A02`.

**Owned paths**

`crates/kizunasearch-runtime/src/cloud/`, `tests/access/cloud/`, `tools/checks/A04.json`, `docs/content/features/A04.md`.

1. Implement allowlisted catalog reads, reviewed migration submission and history reconciliation using the pinned Management API contract supplied by the orchestrator. Resolve endpoint-specific scopes. Refuse unsupported transaction modes and route offline or self-hosted profiles to their local adapters.
2. Detect rate limits and transient errors. Reconcile unknown writes using history and the project ledger before any retry. Record only redacted provider request references, grant class and outcome.

**Acceptance**

- Simulate grant narrowing, a 429, timeout after a successful commit, a missing extension and history without the expected ledger record. A database-write scope never substitutes for an application search session.

**Verification**

```sh
python3 -B tools/verify.py A04
```

## OP04 Validate automatic Cloud setup

The orchestrator owns this checkpoint. It depends on `A04`, `R04`.

1. With the named staging authorization, prove project selection, inspection, reviewed application and revocation in a new disposable Cloud project. Record exact grants, supported extension versions, migration history and invocation under intended roles.
2. Run the unsupported-scope path with a read-only grant. If project-scoped access is unavailable, retain the failure and restrict claims to the routes actually tested.

**Acceptance**

- A supported path uses one consent and one review with zero manual SQL. A second attempt after a lost response shows one revision. An unavailable grant leaves Cloud automation unverified.

## OP05 Verify partner eligibility independently

The orchestrator owns this checkpoint. It depends on `A03`, `OP04`.

1. Check current partner requirements and approval state. Prepare a private review packet with consent screenshots, revocation, retention and support procedures. Submit only with explicit approval. Verify the real dashboard launch after enablement.

**Acceptance**

- A signed launch and project match are proven in the supported environment. Without approval keep partner controls hidden. This evidence gates partner claims only.
