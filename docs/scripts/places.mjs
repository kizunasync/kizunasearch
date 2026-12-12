import { execFileSync } from 'node:child_process'
import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs'
import { coordinates, places, placesConfig, queries } from '../shared/places.mjs'
import embeddings from '../shared/vectors.json' with { type: 'json' }
import { plan } from '../../packages/cli/planner.mjs'

const vector = values => {
  if (values?.length !== 384 || !values.every(Number.isFinite)) throw Error('Invalid MiniLM embedding')
  return JSON.stringify(values)
}

export function preparePlaces(root, assets) {
  const directory = root + 'docs/generated/places/'
  mkdirSync(directory, { recursive: true })
  const rows = places.map(place => {
    const { lng, lat } = coordinates(place.east, place.north)
    const title = place.label.replaceAll("'", "''")
    const coords = 'st_setsrid(st_makepoint(' + lng + ', ' + lat + '), 4326)::geography'
    const embedding = vector(embeddings.places[place.label])
    return "  (" + Number(place.id) + ", '" + title + "', 'cafe', " + coords + ", '" + embedding + "', true)"
  })
  for (const text of queries) vector(embeddings.queries[text])

  const fixture = `begin;
create extension if not exists postgis with schema extensions;
create extension if not exists vector with schema extensions;
set local search_path = pg_catalog, extensions;

create table public.places (
  id integer primary key,
  title text not null,
  category text not null,
  location geography(Point,4326) not null,
  embedding vector(384),
  published boolean not null default false
);
alter table public.places enable row level security;
create policy published_places on public.places
  for select to anon, authenticated using (published);
revoke all on public.places from public, anon, authenticated;
grant select on public.places to anon, authenticated;
insert into public.places (id, title, category, location, embedding, published) values
${rows.join(',\n')};
commit;
`
  const search = plan(placesConfig)
  writeFileSync(directory + 'places.sql', fixture)
  writeFileSync(directory + 'search.sql', search.sql)
  writeFileSync(directory + 'places.json', JSON.stringify(search.config, null, 2) + '\n')
  writeFileSync(directory + 'queries.json', JSON.stringify(embeddings.queries) + '\n')
  copyFileSync(root + 'examples/places/encode.py', directory + 'encode.py')
  copyFileSync(root + 'examples/places/README.md', directory + 'README.md')
  copyFileSync(root + 'LICENSE', directory + 'LICENSE')
  const files = ['places.sql', 'search.sql', 'queries.json', 'places.json', 'encode.py', 'README.md', 'LICENSE']
  writeFileSync(assets + 'downloads/kizunasearch-places.zip',
    execFileSync('zip', ['-X', '-q', '-', ...files], { cwd: directory }))
}
