-- Public content is read-only for visitors and ordinary accounts.
revoke insert, update, delete, truncate on
  public.knowledge_items, public.platform_versions, public.transcript_sources,
  public.claims, public.evidence, public.analyses, public.visuals,
  public.search_documents, public.knowledge_item_localizations, public.evidence_translations,
  public.sources
from public, anon, authenticated;

-- The publication service uses service_role. This also guards against a broad
-- Storage write policy accidentally added for a future private uploads bucket.
create policy "published longform objects cannot be uploaded"
on storage.objects as restrictive for insert to anon, authenticated
with check (bucket_id <> 'longform-published');

create policy "published longform objects cannot be deleted"
on storage.objects as restrictive for delete to anon, authenticated
using (bucket_id <> 'longform-published');

create policy "published longform objects cannot be moved"
on storage.objects as restrictive for update to anon, authenticated
using (bucket_id <> 'longform-published')
with check (bucket_id <> 'longform-published');

drop policy if exists "users own reading states" on public.reading_states;
revoke all on public.reading_states from public, anon, authenticated;
grant select, insert, update, delete on public.reading_states to authenticated;

create policy "read own reading states" on public.reading_states for select to authenticated
using (user_id = (select auth.uid()));

create policy "insert own public card state" on public.reading_states for insert to authenticated
with check (user_id = (select auth.uid()) and public.is_public_item(item_id));

create policy "update own public card state" on public.reading_states for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()) and public.is_public_item(item_id));

create policy "delete own reading states" on public.reading_states for delete to authenticated
using (user_id = (select auth.uid()));
