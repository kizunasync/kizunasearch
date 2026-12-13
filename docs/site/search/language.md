---
title: "Turn a sentence into a search"
description: "Turn a sentence into an editable query and radius, then search near a point the user chooses."
---

# Turn a sentence into a search

When someone types “coffee within a kilometer”, a language model can suggest `coffee` as the query and `1000` as the radius in meters. Let the person check those values before you run the search. If your form already collects them separately, you can [call geosearch directly](/search/geo).

## Request a suggestion

Start a [local Ollama chat model](https://docs.ollama.com/api/chat) and set `CHAT_MODEL` to its installed name. The CLI sends the sentence to the server at `127.0.0.1:11434`.

::: code-group

```sh [npm]
npx kizunasearch interpret --model "$CHAT_MODEL" \
  --query "coffee within a kilometer" --json
```

```sh [pnpm]
pnpm dlx kizunasearch interpret --model "$CHAT_MODEL" \
  --query "coffee within a kilometer" --json
```

```sh [yarn]
yarn dlx kizunasearch interpret --model "$CHAT_MODEL" \
  --query "coffee within a kilometer" --json
```

```sh [bun]
bunx kizunasearch interpret --model "$CHAT_MODEL" \
  --query "coffee within a kilometer" --json
```

:::

For “coffee within a kilometer”, the model might suggest the following values.

```json
{
  "proposal": {
    "query": "coffee",
    "radius_m": 1000
  },
  "requiresReview": true
}
```

The CLI accepts a `query` and an optional positive whole number of meters in `radius_m`. The proposal can't set a location or run SQL. Check the suggested units and wording, especially when the sentence excludes a place or category.

## Let the user change the filters

Keep the original sentence visible while the user edits the suggestion. If the proposal includes a radius, let the user choose a starting point on the map. You can keep those coordinates out of the model request. After confirmation, pass the values to your [geosearch function](/search/geo).

<ClientSetup platform="vanilla" />

```js
async function findPlaces(supabase, query, location, radius) {
  const { data, error } = await supabase.rpc('kizunasearch_places', {
    q: query,
    options: {
      lat: location.latitude,
      lng: location.longitude,
      radius_m: radius,
    },
  })

  if (error) throw error
  return data
}
```

If an interpretation fails, leave the original text in the input and let the user run a standard search. You only need an [embedding model](/search/embeddings) if you also want to compare results by meaning.
