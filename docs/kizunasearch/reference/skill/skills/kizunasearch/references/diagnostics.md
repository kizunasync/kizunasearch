# Diagnose a KizunaSearch project

> This draft follows the KizunaSearch product plan. Confirm the released commands and options against the project's documentation before running them.

Confirm the target before inspecting it. The following read-only examples assume an existing Cloud connection.

```sh
kizunasearch status --remote="$PROJECT_REF" --agent=yes
kizunasearch doctor --remote="$PROJECT_REF" --agent=yes --output-format stream-json
```

| Symptom | What to check |
| --- | --- |
| Approval is missing | Show the target and the reviewed diff. Resume when the deployment is authorized. |
| `PLAN_STALE` | Compare the target, grants, source schema and installed revision with the earlier preview. Generate a new plan and surface the change. |
| The RPC is missing | Check the applied migration, function signature, exposed schema, execution grants and PostgREST schema cache. |
| A row is missing | Reproduce the query as the intended caller. Check publication rules, table privileges, RLS and filters before changing ranking. |
| All scores are zero | Compare the query plan under the application role with the indexed PGroonga expression. Check for expressions that prevent index use. |
| The map search is slow | Inspect the radius query plan under the application role. Check the spatial index and keep the exact radius predicate. |
| Semantic results are stale | Compare the source revision with vector status, pending work, provider errors and model revision before suggesting a retry. |

Return a redacted diagnosis and the smallest proposed change. Use the [setup guide](setup.md) for changes that require a new plan.
