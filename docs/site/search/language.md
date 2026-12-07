---
title: "Turn a sentence into a search"
description: "Extract a search phrase and an optional radius from a sentence, let the user correct them and run a bounded search."
---

# Turn a sentence into a search

“Coffee within a kilometer” contains a text query and a distance. You can use a local language model to suggest those two values, then show them to the user before searching. Text and distance searches also work with an ordinary form.

## Request a suggestion

Start a [local Ollama chat model](https://docs.ollama.com/api/chat) and set `CHAT_MODEL` to its installed name. The CLI sends the sentence to the server at `127.0.0.1:11434`.

::: code-group

```sh [npm]
npx kizunasearch interpret --model "$CHAT_MODEL" \
  --query "coffee within a kilometer" --json
```

```sh [pnpm]
pnpm exec kizunasearch interpret --model "$CHAT_MODEL" \
  --query "coffee within a kilometer" --json
```

```sh [yarn]
yarn kizunasearch interpret --model "$CHAT_MODEL" \
  --query "coffee within a kilometer" --json
```

```sh [bun]
bunx kizunasearch interpret --model "$CHAT_MODEL" \
  --query "coffee within a kilometer" --json
```

:::

For that sentence, a useful proposal would look like this.

```json
{
  "proposal": {
    "query": "coffee",
    "radius_m": 1000
  },
  "requiresReview": true
}
```

Only `query` and an optional whole-number `radius_m` are accepted in a proposal. The command cannot supply a user location or run SQL. The proposal can still misunderstand a place, unit or negation.

## Let the user change the filters

Show the original sentence next to the proposed controls. Ask the user to choose a starting point when the radius is present. Keep the point separate from the model input. After the user confirms, send the corrected values to a [geosearch function](/search/geo).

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
