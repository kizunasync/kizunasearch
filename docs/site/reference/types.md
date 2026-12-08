---
title: "Searchable types"
description: "Choose how a field matches, from a misspelled name to an exact UUID, a JSON value or a timestamp range."
---

# Searchable types

Choose **Search** for a field that should help find a row. Choose **In results** for a field the app should receive. These choices are independent. Studio shows how each type matches and explains alternatives for any field marked **Display only**.

## Pick the right match

Use a string for `q`, even for a number. The CLI accepts PostgreSQL names and the short forms below. With `--search name,price:float8` the CLI treats `name` as text and `price` as double precision. Quote arguments that contain square brackets in your shell.

| PostgreSQL type | CLI type | What to enter |
| --- | --- | --- |
| text | `text` | A word or prefix such as `headph`. Spelling tolerance applies. |
| character varying | `varchar` | The same word search as text. |
| text[] | `text[]` | A word in an array element. |
| character varying[] | `varchar[]` | A complete element, with the same case. |
| jsonb | `jsonb` | A word in a value or a JSON fragment such as `{"brand":"Audio"}` for containment. |
| integer[] | `int4[]` | The complete array in PostgreSQL notation, such as `{20,21}`. Order matters. |
| uuid | `uuid` | A complete identifier copied from an accessible row. |
| boolean | `bool` | `true` or `false`. |
| smallint | `int2` | An integer such as `17`. |
| integer | `int4` | An integer such as `200000`. |
| bigint | `int8` | A decimal string. Keep it as a string to preserve large IDs. |
| numeric | `decimal`, `numeric(p,s)` | An exact decimal string such as `19.95`. PostgreSQL compares the original value using a B-tree index. |
| real | `float4` | A decimal such as `1.25`. |
| double precision | `float8` | A decimal such as `-0.125`. |
| timestamp without time zone | `timestamp` | A local date and time such as `2026-02-01 09:30:00`. |
| timestamp with time zone | `timestamptz` | An instant with an offset, such as `2026-02-01T09:30:00Z`. |

PGroonga 3.2.5 can fail when it builds a `real` index on an existing table. The migration widens both the indexed expression and the comparison to double precision. Your column keeps its original type.

## Search one field

Suppose you chose `name`, `tags` and `price` under Search. This call finds items that cost 50 or less. It searches the price column even when a product name also contains 50.

<ClientSetup platform="vanilla" />

::: code-group

```js [KizunaSearch SDK]
import { withSearch } from 'kizunasearch'

const hits = await withSearch(supabase).from('products').search('50', {
  field: 'price',
  comparison: 'lte',
})
```

```js [Supabase RPC]
const { data: hits, error } = await supabase.rpc('kizunasearch_products', {
  q: '50',
  search_field: 'price',
  comparison: 'lte',
})

if (error) throw error
```

:::

Use `match` for the default behavior in the table. Numbers and timestamps also accept `lt`, `lte`, `gt` and `gte`. Supply a field for these comparisons. To combine a text query with a numeric range, use [range filters](/search/filters#limit-a-numeric-field).

## Search several fields

Omit `search_field` to try the default match across all indexed columns. A field that cannot parse the input contributes no match. Use a specific field when a short number or a boolean could match many rows. Only scalar text and varchar return [character positions](/search/highlights).

## Keep decimals exact

PGroonga has operator classes for 15 types in the tested Supabase image. KizunaSearch also uses [PostgreSQL B-tree indexes](https://www.postgresql.org/docs/current/indexes-types.html) for `numeric` and `decimal`. You can search an invoice amount without rounding it to a floating-point number. Use `'19.95'` for the query or pass `{ gte: '19.90', lte: '20.00' }` as a [price range](/search/filters#limit-a-numeric-field). Results carry these amounts as strings to preserve every digit.

## Make a display field searchable

For a JSON document, choose which property people should find. For example, if `details` contains a public title and a private note, expose just the title. Review this change on a staging copy first.

```sql
alter table public.products
  add column search_title text
  generated always as (details ->> 'title') stored;
```

Refresh the schema in Studio and select `search_title` under **Search**. Grant read access only to roles allowed to see the title. A person who can search a column can infer its contents even if you leave **In results** unchecked.

For `date`, use a stored timestamp generated from the date at midnight for range queries. For a file, search a caption or a filename. For embeddings and locations, configure [vector search](/search/hybrid) or [geosearch](/search/geo) separately. [Generated columns](https://www.postgresql.org/docs/current/ddl-generated-columns.html) need an immutable expression. If the value depends on another row, maintain a separate search column when the data changes.

## Check your installation

This query lists the actual indexed types available after enabling the extension. An older PGroonga build may differ. The [PGroonga reference](https://pgroonga.github.io/reference/) describes the operators for each class.

```sql
select distinct o.opcintype::regtype::text as indexed_type
from pg_opclass o
join pg_am a on a.oid = o.opcmethod
where a.amname = 'pgroonga'
order by 1;
```
