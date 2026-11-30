# Add a search box to your app

Start in `setup/` with the file for your platform. Set your project URL and publishable key and sign in before searching a private table. If your app already signs people in with Supabase, use that existing client.

Choose one file for your platform. The files in this folder use the KizunaSearch SDK. The matching files in `supabase/` use the same Supabase client and call the function directly. Only include one version in your app. The components expect your existing Supabase client so that each request keeps the current user's session.

## Prepare your table

These examples call `public.kizunasearch_products`. Use Studio or the CLI to configure search on `public.products` with `id` as the key, `name` as a searchable text column and `brand` in the results. Review and apply the migration in your own project. To use a different table, change the table name or RPC name, the fields and your result model together.

## Choose an integration

Use the Supabase RPC examples with your existing client. The setup files under `setup/` show how to initialize it for each platform. For React, Vue, Svelte, TypeScript, Expo or vanilla JavaScript, the SDK and CLI share one package.

```sh
pnpm add kizunasearch
```

The SDK requires `0.1.1-alpha.1`. The `0.1.0-alpha-1` release contains only the CLI. Until the adapter for your platform is available, choose the example under `supabase/`. The [platform guides](https://search.kizunasync.com/clients/overview) explain each option.

## Check the result

Sign in as a user who can read a product. Search for a word in its name. A successful call returns an array in rank order. Each row has a string `id` and a `fields` object with the selected columns. Try a word you know is absent, then check that another user's private row stays out of the results. Keep an empty list distinct from a failed request.
