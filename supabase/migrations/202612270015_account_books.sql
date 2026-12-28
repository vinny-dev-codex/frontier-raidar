create table public.account_books (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  title text not null check (char_length(title) between 1 and 300),
  author text not null check (char_length(author) <= 300),
  filename text not null check (char_length(filename) between 1 and 255),
  diagram jsonb check (diagram is null or (jsonb_typeof(diagram) = 'object' and octet_length(diagram::text) <= 65536)),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index account_books_recent on public.account_books(user_id, created_at desc, id);
alter table public.account_books enable row level security;
revoke all on public.account_books from public, anon, authenticated;
grant select, insert, update, delete on public.account_books to authenticated;
create policy "account owns books" on public.account_books for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('account-books', 'account-books', false, 50000000, array['application/pdf','application/epub+zip']);

-- Restrictive guard also applies if a broad storage policy already exists.
create policy "account books stay in own folder" on storage.objects as restrictive
for all to anon, authenticated
using (bucket_id <> 'account-books' or (select auth.uid())::text = (storage.foldername(name))[1])
with check (bucket_id <> 'account-books' or (select auth.uid())::text = (storage.foldername(name))[1]);

create policy "account books may be uploaded" on storage.objects for insert to authenticated
with check (bucket_id = 'account-books' and (select auth.uid())::text = (storage.foldername(name))[1]);
create policy "account books may be downloaded" on storage.objects for select to authenticated
using (bucket_id = 'account-books' and (select auth.uid())::text = (storage.foldername(name))[1]);
create policy "account books may be removed" on storage.objects for delete to authenticated
using (bucket_id = 'account-books' and (select auth.uid())::text = (storage.foldername(name))[1]);
