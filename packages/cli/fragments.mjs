import { searchFunctionAccess } from './lifecycle.mjs'

/** A split uses adjacent words. Its first term starts a word and both terms keep their first and last letters. */
export const fragmentInputSQL = `select raw, case
      when raw collate "C" ~ '^[a-z0-9]{4}$' then '(^|[^[:alnum:]])' || left(raw,2)
      when raw collate "C" ~ '^[a-z0-9]+$' then
        '(^|[^[:alnum:]])' || left(raw,1) || '[[:alnum:]]*([^[:alnum:]]+[[:alnum:]]*)?' || right(raw,1)
      end as candidate
    from active where (select bare from gate) and prefix
      and (raw collate "C" !~ '^[a-z0-9 ]+$' or
        (char_length(raw) >= 4 and raw collate "C" !~ '(^| )[a-z0-9]( |$)'
          and cardinality(regexp_split_to_array(raw,' +')) <= 4))`

export function fragmentSQL(config) {
  if (!config.fragments) return ''
  const name = 'public."ks_fragments_' + config.table + '"'
  return `create function ${name}(label text, phrase text)
returns integer[] language plpgsql immutable strict security invoker
set search_path = pg_catalog
as $fragments$
declare
  source text := lower(left(label,256));
  raw text := lower(btrim(phrase));
  tokens text[];
  term text;
  word text;
  words text[];
  offsets integer[] := '{}';
  start_at integer := 1;
  missing integer;
  idx integer;
  span integer;
  run_size integer;
  best integer;
  last_pos integer;
  last_word integer;
  matched boolean;
  ranges integer[];
  candidate integer[];
begin
  if length(raw) not between 4 and 80 or raw !~ '^[[:alnum:] ]+$'
     or length(source) <> length(left(label,256)) then return null; end if;
  words := regexp_split_to_array(source,'[^[:alnum:]]+');
  foreach word in array words loop
    start_at := start_at + strpos(substr(source,start_at),word)-1;
    offsets := array_append(offsets,start_at-1);
    start_at := start_at + length(word);
  end loop;
  if cardinality(words)>32 then return null; end if;
  for pivot in 0..(case when strpos(raw,' ')=0 then length(raw)-2 else 0 end) loop
    if pivot=1 then continue; end if;
    tokens := case when pivot=0 then regexp_split_to_array(raw,' +') else array[left(raw,pivot),substr(raw,pivot+1)] end;
    if cardinality(tokens)>4 then return null; end if;
    ranges := '{}';
    last_word := 0;
    last_pos := 0;
    foreach term in array tokens loop
      matched := false;
      if length(term)<2 then exit; end if;
      for w in greatest(1,last_word)..cardinality(words) loop
        word := words[w];
        if pivot>0 and last_word>0 and w<>last_word+1 then continue; end if;
        idx := strpos(word,term);
        if idx>0 and (idx=1 or (pivot=0 and cardinality(tokens)>1 and length(term)>=4 and idx+length(term)-1=length(word)))
          and offsets[w]+idx-1>=last_pos then
          ranges := ranges || array[array[offsets[w]+idx-1,length(term)]];
          last_pos := offsets[w]+idx-1+length(term);
          matched := true;
        elsif w>last_word and length(term)>=5 and left(term,1)=left(word,1) and right(term,1)=right(word,1) then
          missing := length(word)-length(term);
          if missing=-1 then
            for j in 1..length(term) loop
              if overlay(term placing '' from j for 1)=word then
                ranges := ranges || array[array[offsets[w],length(word)]];
                matched := true;
                exit;
              end if;
            end loop;
          elsif missing between 1 and 3 and length(term)*3>=length(word)*2 then
            idx := 1;
            run_size := 0;
            best := 0;
            candidate := '{}';
            for j in 1..length(word) loop
              if substr(word,j,1)=substr(term,idx,1) then
                if run_size=0 then span := offsets[w]+j-1; end if;
                run_size := run_size+1;
                idx := idx+1;
                best := greatest(best,run_size);
              elsif run_size>0 then
                candidate := candidate || array[array[span,run_size]];
                run_size := 0;
              end if;
            end loop;
            if run_size>0 and best>=3 and idx>length(term) then
              ranges := ranges || candidate || array[array[span,run_size]];
              matched := true;
            end if;
          end if;
          if matched then last_pos:=offsets[w]+length(word); end if;
        end if;
        if matched then last_word:=w;exit; end if;
      end loop;
      if not matched then exit; end if;
    end loop;
    if matched then return ranges; end if;
  end loop;
  return null;
end
$fragments$;
${searchFunctionAccess(config, name + '(text,text)')}`
}
