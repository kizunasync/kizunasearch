# Support geographic and text proximity

[Execution index](../README.md) · [Shared instructions](../../../CONVENTIONS.md) · [Verification](../verification.md)

Distance between terms belongs to lexical ranking. Distance between points is a separate capability. The editor labels these controls **Word proximity** and **Distance from origin**. Do not infer a user's location while typing. The demo starts from an explicitly marked public pin.

Use WGS84 geography and meters. For stored points validate the type, SRID and index expression. For separate columns construct longitude first and reject invalid coordinate pairs at the planned boundary. Preserve null locations for ordinary text search and exclude them from explicit geographic filters. Keep exact checks after any index prefilter. The fixture result near the equator does not justify a global longitude optimization.

The [PostGIS radius predicate](https://postgis.net/docs/ST_DWithin.html) accepts meters for geography. [Exact distance](https://postgis.net/docs/ST_Distance.html) supplies the displayed distance and nearest order. Nearest means nearest among the full eligible matches. A top lexical page sorted by distance violates this promise.

## G01 Define coordinate mapping and a geographic fixture

Assign this work to `cursor-developer`. It depends on `C05`, `F04`.

**Owned paths**

`crates/kizunasearch-core/src/geo/`, `tests/fixtures/places/`, `tests/conformance/geo/`, `tools/checks/G01.json`, `docs/content/features/G01.md`.

1. Add point or paired-column mapping, hard radius, optional bounding box and distance preference. Identify named latitude and longitude in wire data and serialize the PostGIS pair in the required order.
2. Create synthetic Rome cafés, a nearer low-ranked venue, a members-only point, a missing location and pairs near the date line and high latitudes. Freeze independent expected membership and distance tolerances.

**Acceptance**

- Validate zero, signed longitude, exact limits, nonfinite values, partial pairs, reversed bounds, unsupported SRID and missing origin. Preserve a valid antimeridian-spanning viewport.

**Verification**

```sh
python3 -B tools/verify.py G01
```

## G02 Generate the radius and viewport predicates

Assign this work to `cursor-developer`. It depends on `G01`, `L06`.

**Owned paths**

`crates/kizunasearch-core/src/sql/geo/`, `crates/kizunasearch-core/src/compose.rs`, `tests/sql/geo/`, `tools/checks/G02.json`, `docs/content/features/G02.md`.

1. Generate a matching GiST expression where the target supports it. Apply the exact radius and inclusive viewport to the eligible relation before facets, ranking and limits. Split wrapped longitude bounds into two intervals.
2. Sort exact distance ascending then key for nearest-first. In preference mode use distance only to break relevance ties. Return unrounded meters and request origin class without reflecting private coordinates in logs.

**Acceptance**

- Check the exact boundary, inside and outside controls, nulls, large radius, dateline crossing and a polar fixture. Confirm that a closer low-relevance result outside the original page moves to first place.

**Verification**

```sh
python3 -B tools/verify.py G02
```

## G03 Wire location through the public surfaces

Assign this work to `cursor-developer`. It depends on `G02`, `U04`, `I05`, `I06`, `I07`, `S02`.

**Owned paths**

`dashboard/src/geo/`, `crates/kizunasearch-cli/src/commands/location.rs`, `contracts/fixtures/location/`, `tests/interfaces/location/`, `sdks/typescript/src/location.ts`, `tools/checks/G03.json`, `docs/content/features/G03.md`.

1. Bind the capability through the operation descriptors. Add a point picker, unit labels and named latitude, longitude, viewport and radius options. Use meters on the wire and keep display conversions at the edge.
2. Require deliberate location consent. Keep the pin editable and separate hard constraints from a ranking preference. Return an actionable error when a user asks for travel time without a routing provider.

**Acceptance**

- Compare the café CLI command, editor draft, JS example and protocol fixture. Reject a missing origin, keep explicit filters after a denied location request and ensure shared links omit private coordinates.

**Verification**

```sh
python3 -B tools/verify.py G03
```

## OP08 Measure geographic plans under application roles

The orchestrator owns this checkpoint. It depends on `G03`, `OP03`.

1. Use the exact-distance oracle on an authorized isolated fixture. Compare anonymous, tenant and owner results for radius, viewport and nearest sorting. Record actual access paths, buffers and latency before proposing any acceleration.
2. Repeat at high latitude and across the date line. Only compare a conservative prefilter when it can prove a superset of all qualifying points.

**Acceptance**

- Require exact membership and order at the chosen tolerance for every role. A faster plan with a single lost point fails. An owner index scan alone does not establish application performance.
