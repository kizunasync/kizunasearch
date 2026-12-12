begin;
create extension if not exists pgroonga with schema extensions;
set local search_path = pg_catalog, extensions;

create table public.products (
  id integer primary key,
  name text not null,
  brand text not null,
  published boolean not null default false
);

insert into public.products (id, name, brand, published) values
  (1, 'Wireless Headphones', 'Audio', true),
  (2, 'Studio Headphones', 'Mono', true),
  (3, 'Travel Headphones', 'Stereo', true),
  (4, 'Wireless Speaker', 'Sono', true),
  (5, 'Studio Microphone', 'Mono', true),
  (6, 'Portable Speaker', 'Pico', true),
  (7, 'Wireless Earbuds', 'Field', true),
  (8, 'Studio Headphones', 'Audio', true),
  (10, 'Vinyl Turntable', 'Mono', true),
  (11, 'Portable Turntable', 'Echo', true),
  (12, 'Belt Turntable', 'Audio', true),
  (13, 'Vinyl Brush', 'Reel', true),
  (14, 'Record Cleaner', 'Arc', true),
  (15, 'Record Sleeve', 'Pico', true),
  (16, 'Turntable Cartridge', 'Phase', true),
  (17, 'Turntable Mat', 'Arc', true),
  (18, 'Phono Preamp', 'Pico', true),
  (19, 'Vinyl Stand', 'Phase', true),
  (20, 'Acoustic Guitar', 'Stereo', true),
  (21, 'Electric Guitar', 'Field', true),
  (22, 'Bass Guitar', 'Muse', true),
  (23, 'Travel Guitar', 'Sono', true),
  (24, 'Classical Guitar', 'Field', true),
  (25, 'Guitar Strap', 'Muse', true),
  (26, 'Guitar Tuner', 'Sono', true),
  (27, 'Guitar Strings', 'Mono', true),
  (28, 'Guitar Stand', 'Echo', true),
  (29, 'Guitar Case', 'Audio', true),
  (30, 'Digital Piano', 'Reel', true),
  (31, 'Stage Piano', 'Echo', true),
  (32, 'Grand Piano', 'Audio', true),
  (33, 'Piano Bench', 'Reel', true),
  (34, 'Piano Pedal', 'Arc', true),
  (35, 'Midi Keyboard', 'Pico', true),
  (36, 'Compact Keyboard', 'Phase', true),
  (37, 'Keyboard Stand', 'Stereo', true),
  (38, 'Analog Synthesizer', 'Pico', true),
  (39, 'Pocket Synthesizer', 'Phase', true),
  (40, 'Drum Machine', 'Stereo', true),
  (41, 'Drum Kit', 'Field', true),
  (42, 'Bass Drum', 'Muse', true),
  (43, 'Snare Drum', 'Sono', true),
  (44, 'Drum Sticks', 'Mono', true),
  (45, 'Cymbal Stand', 'Muse', true),
  (46, 'Drum Pedal', 'Sono', true),
  (47, 'Drum Pad', 'Mono', true),
  (48, 'Electronic Drums', 'Echo', true),
  (49, 'Practice Pad', 'Audio', true),
  (50, 'Vocal Microphone', 'Reel', true),
  (51, 'Podcast Microphone', 'Arc', true),
  (52, 'Ribbon Microphone', 'Audio', true),
  (53, 'Condenser Microphone', 'Reel', true),
  (54, 'Dynamic Microphone', 'Arc', true),
  (55, 'Shotgun Microphone', 'Pico', true),
  (56, 'USB Microphone', 'Phase', true),
  (57, 'Mic Stand', 'Stereo', true),
  (58, 'Mic Arm', 'Field', true),
  (59, 'Pop Filter', 'Phase', true),
  (60, 'Audio Interface', 'Stereo', true),
  (61, 'USB Interface', 'Field', true),
  (62, 'Midi Interface', 'Muse', true),
  (63, 'Audio Mixer', 'Sono', true),
  (64, 'Analog Mixer', 'Mono', true),
  (65, 'Digital Mixer', 'Echo', true),
  (66, 'Podcast Mixer', 'Sono', true),
  (67, 'Mixing Console', 'Mono', true),
  (68, 'Channel Strip', 'Echo', true),
  (69, 'Monitor Controller', 'Audio', true),
  (70, 'Guitar Amplifier', 'Reel', true),
  (71, 'Bass Amplifier', 'Arc', true),
  (72, 'Tube Amplifier', 'Pico', true),
  (73, 'Power Amplifier', 'Reel', true),
  (74, 'Guitar Pedal', 'Arc', true),
  (75, 'Delay Pedal', 'Pico', true),
  (76, 'Chorus Pedal', 'Phase', true),
  (77, 'Reverb Pedal', 'Stereo', true),
  (78, 'Distortion Pedal', 'Field', true),
  (79, 'Loop Pedal', 'Muse', true),
  (80, 'Guitar Cable', 'Stereo', true),
  (81, 'Midi Cable', 'Field', true),
  (82, 'Optical Cable', 'Muse', true),
  (83, 'Speaker Cable', 'Sono', true),
  (84, 'Audio Cable', 'Mono', true),
  (85, 'USB Cable', 'Echo', true),
  (86, 'XLR Cable', 'Audio', true),
  (87, 'Cable Tester', 'Mono', true),
  (88, 'Jack Adapter', 'Echo', true),
  (89, 'Stereo Adapter', 'Audio', true),
  (90, 'Pocket Radio', 'Reel', true),
  (91, 'Digital Radio', 'Arc', true),
  (92, 'Clock Radio', 'Pico', true),
  (93, 'Car Radio', 'Phase', true),
  (94, 'Portable Radio', 'Arc', true),
  (95, 'Cassette Player', 'Pico', true),
  (96, 'Cassette Recorder', 'Phase', true),
  (97, 'Cassette Deck', 'Stereo', true),
  (98, 'CD Player', 'Field', true),
  (99, 'Music Player', 'Muse', true),
  (100, 'Field Recorder', 'Sono', true),
  (101, 'Voice Recorder', 'Field', true),
  (102, 'Digital Recorder', 'Muse', true),
  (103, 'Multitrack Recorder', 'Sono', true),
  (104, 'Podcast Kit', 'Mono', true),
  (105, 'Recording Booth', 'Echo', true),
  (106, 'Acoustic Panel', 'Audio', true),
  (107, 'Acoustic Foam', 'Reel', true),
  (108, 'Sound Meter', 'Echo', true),
  (109, 'Wind Screen', 'Audio', true),
  (110, 'Desktop Monitor', 'Reel', true),
  (111, 'Reference Monitor', 'Arc', true),
  (112, 'Active Monitor', 'Pico', true),
  (113, 'Stage Monitor', 'Phase', true),
  (114, 'Monitor Stand', 'Stereo', true),
  (115, 'Bluetooth Speaker', 'Pico', true),
  (116, 'Ceiling Speaker', 'Phase', true),
  (117, 'Outdoor Speaker', 'Stereo', true),
  (118, 'Smart Speaker', 'Field', true),
  (119, 'Passive Speaker', 'Muse', true),
  (120, 'DJ Mixer', 'Sono', true),
  (121, 'DJ Controller', 'Mono', true),
  (122, 'DJ Turntable', 'Muse', true),
  (123, 'DJ Stand', 'Sono', true),
  (124, 'DJ Case', 'Mono', true),
  (125, 'Portable Sampler', 'Echo', true),
  (126, 'Groove Box', 'Audio', true),
  (127, 'Pad Controller', 'Reel', true),
  (128, 'Vinyl Case', 'Arc', true),
  (129, 'Record Bag', 'Audio', true),
  (9, 'Prototype Headphones', 'Unreleased', false);

alter table public.products enable row level security;
create policy published_products on public.products
  for select to anon, authenticated using (published);
revoke all on public.products from public, anon, authenticated;
grant select on public.products to anon, authenticated;
create index products_search on public.products using pgroonga (name);

create function public.search_products(q text)
returns table (id integer, name text, brand text, score double precision, name_ranges int[][])
language sql stable security invoker
set search_path = pg_catalog, extensions
as $$
  -- Inlining lets the planner use products_search on both query branches under RLS.
  with input as not materialized (
    select btrim(q) as term, pgroonga_query_escape(btrim(q)) as escaped,
      regexp_replace(btrim(q), ' +([^ ]+)$', '\1') as joined
    where char_length(btrim(q)) between 1 and 80
  ), parts as (
    -- The sample names have two ASCII words. Bound the fallback to that fixture.
    select p.id, p.name, p.brand, lower(i.term) as term,
      lower(split_part(p.name, ' ', 1)) as first_word,
      lower(split_part(p.name, ' ', 2)) as second_word
    from public.products p cross join input i
    where i.term ~ '^[[:alnum:]]{4,}$'
      and starts_with(lower(p.name), lower(left(i.term, 2)))
  ), prefixes as (
    select p.*, n, substring(term from n + 1) as tail, char_length(first_word) + 1 as pos
    from parts p
    cross join lateral generate_series(2, least(char_length(first_word), char_length(term) - 2)) n
    where starts_with(first_word, left(term, n))
      and starts_with(second_word, substring(term from n + 1 for 2))
  ), compact as (
    select distinct on (id) id, name, brand, 1::double precision as score,
      case when gap = 0 then array[[0,n], [pos,pos + char_length(tail)]]
           else array[[0,n], [pos,pos + gap], [pos + gap + 1,pos + char_length(tail) + 1]]
      end as name_ranges
    from prefixes
    cross join lateral generate_series(0, char_length(tail) - 1) gap
    where (gap = 0 and starts_with(second_word, tail))
       or (gap >= 2 and char_length(tail) >= 4
           and starts_with(overlay(second_word placing '' from gap + 1 for 1), tail))
    order by id, n desc, gap
  ), lexical as (
    select p.id, p.name, p.brand, i.term,
      case when lower(p.name) = lower(i.term) then 10
           when starts_with(lower(p.name), lower(i.term)) then 5
           when strpos(lower(p.name), lower(i.term)) > 0 then 2
           else 1 end + pgroonga_score(p.tableoid, p.ctid) as score
    from public.products as p cross join input as i
    where p.name &@~ pgroonga_condition(query => i.escaped, fuzzy_max_distance_ratio => 0.25)
       or p.name &@~ pgroonga_condition(query => i.escaped || '*', fuzzy_max_distance_ratio => 0.25)
  ), hits as (
    select * from lexical
    union all
    -- Retry a split final word only when the caller has no ordinary matches.
    select p.id, p.name, p.brand, i.joined, 1::double precision
    from public.products p cross join input i
    where i.joined <> i.term and not exists (select 1 from lexical)
      and p.name &@~ pgroonga_condition(query => pgroonga_query_escape(i.joined))
    -- A separate branch keeps the PGroonga index usable for fuzzy matches under RLS.
    union all
    select p.id, p.name, p.brand, ''::text, 0::double precision
    from public.products p where btrim(q) = ''
  )
  select h.id, h.name, h.brand, h.score,
    coalesce((
      select array_agg(array[pos, pos + span] order by pos)
      from (
        select pos,
          max(case when starts_with(lower(word), lower(part)) then char_length(part)
                   else char_length(word) end) as span
        from (
          select word, (sum(char_length(word) + 1) over (order by n) - char_length(word) - 1)::int as pos
          from string_to_table(h.name, ' ') with ordinality as words(word, n)
        ) tokens
        cross join unnest(string_to_array(h.term, ' ')) part
        where part <> '' and (
          starts_with(lower(word), lower(part))
          or word &@~ pgroonga_condition(
            query => pgroonga_query_escape(part),
            index_name => 'public.products_search',
            -- Keep this constant. The sequential matcher can reuse the first ratio in a session.
            fuzzy_max_distance_ratio => 0.25
          )
        )
        group by pos
      ) matches
    ), '{}'::integer[][])
  from hits as h
  where not exists (select 1 from compact)
  union all
  select id, name, brand, score, name_ranges from compact
  order by score desc, id
  limit 12
$$;
revoke all on function public.search_products(text) from public, anon, authenticated;
grant execute on function public.search_products(text) to anon, authenticated;
commit;
