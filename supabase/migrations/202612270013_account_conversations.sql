create table public.assistant_conversations (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  title text check (char_length(title) <= 180),
  messages jsonb not null check (jsonb_typeof(messages) = 'array' and octet_length(messages::text) <= 1100000),
  version integer not null default 1 check (version >= 1),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index assistant_conversations_recent on public.assistant_conversations (user_id, updated_at desc, id);
alter table public.assistant_conversations enable row level security;
revoke all on public.assistant_conversations from public, anon, authenticated;
grant select, insert, update, delete on public.assistant_conversations to authenticated;
create policy "account owns assistant conversation"
on public.assistant_conversations for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
