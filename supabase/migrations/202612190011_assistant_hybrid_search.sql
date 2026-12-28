-- Server-only search over published cards and their indexed claims/evidence.
-- The service role calls this function; it never returns private card content.
create or replace function public.assistant_hybrid_search(
  query_text text,
  query_embedding extensions.vector(768),
  excluded_item uuid default null,
  match_count integer default 8
) returns table (item_id uuid, score double precision)
language sql stable security invoker set search_path = '' as $$
  with words as (
    select distinct term from (
      select lower(m[1]) term from pg_catalog.regexp_matches(left(coalesce(query_text, ''), 2000), '[A-Za-z0-9]{3,}', 'g') m
      union all
      select pg_catalog.substr(left(query_text, 2000), n, 2)
      from pg_catalog.generate_series(1, greatest(pg_catalog.char_length(left(coalesce(query_text, ''), 2000)) - 1, 0)) n
      where pg_catalog.substr(query_text, n, 2) ~ '^[一-鿿]{2}$'
    ) t where term is not null
  ), public_text as (
    select ki.id item_id, pg_catalog.concat_ws(' ', ki.title, ki.summary_zh, pg_catalog.array_to_string(ki.tags, ' ')) content
    from public.knowledge_items ki where ki.status = 'ready' and (excluded_item is null or ki.id <> excluded_item)
    union all
    select c.item_id, pg_catalog.concat_ws(' ', c.title_zh, c.assessment_zh)
    from public.claims c join public.knowledge_items ki on ki.id = c.item_id
    where ki.status = 'ready' and (excluded_item is null or ki.id <> excluded_item)
    union all
    select c.item_id, e.quote from public.evidence e join public.claims c on c.id = e.claim_id
    join public.knowledge_items ki on ki.id = c.item_id
    where ki.status = 'ready' and (excluded_item is null or ki.id <> excluded_item)
    union all
    select kl.item_id, kl.content::text from public.knowledge_item_localizations kl
    join public.knowledge_items ki on ki.id = kl.item_id
    where ki.status = 'ready' and (excluded_item is null or ki.id <> excluded_item)
  ), lexical_candidates as (
    select p.item_id, max((select count(*) from words w where pg_catalog.strpos(pg_catalog.lower(p.content), w.term) > 0)) as matches
    from public_text p group by p.item_id
  ), lexical as (
    select item_id, row_number() over (order by matches desc, item_id) rank from lexical_candidates where matches >= least(2, (select count(*) from words)) and matches > 0 order by matches desc, item_id limit 80
  ), semantic_documents as (
    select sd.item_id, sd.embedding OPERATOR(extensions.<=>) query_embedding distance
    from public.search_documents sd join public.knowledge_items ki on ki.id = sd.item_id
    where ki.status = 'ready' and (excluded_item is null or ki.id <> excluded_item)
      and sd.embedding is not null and query_embedding is not null
      and sd.document_type in ('summary', 'claim', 'evidence_group', 'tags')
    order by sd.embedding OPERATOR(extensions.<=>) query_embedding limit 200
  ), semantic_items as (
    select item_id, min(distance) distance from semantic_documents where distance <= 0.65 group by item_id
  ), semantic as (
    select item_id, row_number() over (order by distance, item_id) rank from semantic_items
  ), combined as (
    select l.item_id, 1.0 / (20 + l.rank) contribution from lexical l
    union all select s.item_id, 1.0 / (20 + s.rank) from semantic s
  )
  select combined.item_id, sum(contribution)::double precision as score from combined
  group by combined.item_id order by score desc, combined.item_id
  limit greatest(1, least(match_count, 20));
$$;
revoke all on function public.assistant_hybrid_search(text, extensions.vector, uuid, integer) from public, anon, authenticated;
grant execute on function public.assistant_hybrid_search(text, extensions.vector, uuid, integer) to service_role;
