create table public.assistant_feedback (
  response_id uuid primary key,
  category text not null,
  note text not null check (char_length(note) <= 2000),
  snapshot jsonb not null check (octet_length(snapshot::text) <= 400000),
  status text not null default 'new',
  created_at timestamptz not null default now()
);

alter table public.assistant_feedback enable row level security;
revoke all on public.assistant_feedback from public, anon, authenticated;
grant insert, select on public.assistant_feedback to service_role;
create index assistant_feedback_recent on public.assistant_feedback (created_at desc);
