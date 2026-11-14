# Set up search on an existing Supabase project

> This draft follows the KizunaSearch product plan. Confirm the released commands and options against the project's documentation before running them.

Identify the target, installed KizunaSearch release and authorized connection. Check the CLI help before using the commands below. For Supabase Cloud, obtain access to the intended project through the owner's approved connection. For a private deployment, use its authorized profile. If the CLI is unavailable, use the verified release installation guide. Avoid guessing a package name.

## Preview a Cloud deployment

Set `PROJECT_REF` to the confirmed project reference. Inspect access, available extensions, the primary key, application roles and column types. For the following example, adapt the proposed `kizunasearch.jsonc` to the actual schema. Only include columns the owner intends to expose through results, counts, ranking and highlights.

```json
{
  "version": 1,
  "indexes": [
    {
      "name": "products",
      "table": "public.products",
      "key": "id",
      "search": { "name": 5, "description": 1 },
      "highlight": ["name", "description"],
      "filter": ["brand", "price"],
      "facet": ["brand"],
      "sort": ["price"],
      "return": ["id", "name", "description", "brand", "price", "image_url"],
      "where": { "published": true },
      "roles": ["anon", "authenticated"],
      "typos": "auto",
      "prefix": true
    }
  ]
}
```

Run the inspection before finalizing the configuration, then generate a preview.

```sh
kizunasearch inspect --remote="$PROJECT_REF" --agent=yes
kizunasearch plan --config kizunasearch.jsonc --remote="$PROJECT_REF" --agent=yes
```

Check the resolved target, generated SQL, grants, locked tables and exposed fields. The example should expose only published products visible under existing row-level security policies. Record the plan hash and proposed changes. For deployment through Git, export the reviewed migration and let the team's pipeline apply it once.

## Apply an approved deployment

Use the direct deployment path only when authorized for this target and plan. Supply the reviewed digest as `PLAN_HASH`. If the plan changes, return to preview.

```sh
kizunasearch apply --config kizunasearch.jsonc --plan "$PLAN_HASH" --remote="$PROJECT_REF" --agent=yes --yes
kizunasearch status --remote="$PROJECT_REF" --agent=yes
kizunasearch doctor --remote="$PROJECT_REF" --agent=yes --output-format stream-json
kizunasearch search products "wirless headph" --remote="$PROJECT_REF" --agent=yes
```

Verify that the installed revision matches the preview. Use [client search](search.md) for application checks and [diagnostics](diagnostics.md) if installation or search fails.
