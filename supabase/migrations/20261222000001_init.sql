-- رحلة أهل البقرة — Supabase schema mirroring the Google Sheets tables.
-- RLS is enabled with NO policies: anon/authenticated get nothing.
-- All access goes through the api Edge Function with the service role,
-- after session + role checks replicated from Code.gs.

create table if not exists public.users (
  id text primary key,
  role text not null check (role in ('admin','teacher','student')),
  name text not null default '',
  username text not null default '',
  phone text not null default '',
  email text not null default '',
  "groupId" text not null default '',
  active boolean not null default true,
  salt text not null default '',
  hash text not null default '',
  "mustChange" boolean not null default false,
  "createdBy" text not null default '',
  "createdAt" timestamptz,
  "lastLogin" timestamptz
);
create table if not exists public.groups (
  id text primary key,
  name text not null default '',
  "teacherId" text not null default '',
  active boolean not null default true,
  "createdAt" timestamptz
);
create table if not exists public.sessions (
  token text primary key,
  "userId" text not null,
  expires bigint not null
);
create table if not exists public.progress (
  "userId" text primary key,
  data jsonb,
  summary jsonb,
  "updatedAt" timestamptz
);
create table if not exists public.attendance (
  id bigint generated always as identity primary key,
  "groupId" text not null,
  date date not null,
  "userId" text not null,
  status text not null,
  by text not null default '',
  at timestamptz
);
create table if not exists public.homework (
  id text primary key,
  "groupId" text not null,
  text text not null default '',
  due date,
  by text not null default '',
  "createdAt" timestamptz
);
create table if not exists public.notes (
  id text primary key,
  "userId" text not null,
  "teacherId" text not null default '',
  date timestamptz,
  note text not null default '',
  grade text not null default ''
);
create table if not exists public.records (
  id text primary key,
  "userId" text not null,
  date date not null,
  "from" int not null,
  "to" int not null,
  kind text not null,
  note text not null default '',
  by text not null default '',
  at timestamptz
);
create table if not exists public.certificates (
  id text primary key,
  no text not null,
  "userId" text not null,
  date date not null,
  title text not null default '',
  reason text not null default '',
  by text not null default '',
  at timestamptz
);
create table if not exists public.audit (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  "actorId" text not null default '',
  "actorName" text not null default '',
  action text not null default '',
  target text not null default '',
  details text not null default ''
);
-- login throttling (replaces Apps Script CacheService counters)
create table if not exists public.login_fails (
  key text primary key,
  fails int not null default 0,
  "windowStart" timestamptz not null default now()
);

create index if not exists users_username_idx on public.users (lower(username));
create index if not exists users_phone_idx on public.users (phone);
create index if not exists users_group_idx on public.users ("groupId", role);
create index if not exists groups_teacher_idx on public.groups ("teacherId");
create index if not exists sessions_user_idx on public.sessions ("userId");
create index if not exists sessions_expires_idx on public.sessions (expires);
create index if not exists attendance_group_date_idx on public.attendance ("groupId", date);
create index if not exists attendance_user_idx on public.attendance ("userId", date);
create index if not exists homework_group_idx on public.homework ("groupId", "createdAt");
create index if not exists notes_user_idx on public.notes ("userId", date);
create index if not exists records_user_idx on public.records ("userId", date);
create index if not exists certificates_user_idx on public.certificates ("userId", date);
create index if not exists certificates_no_idx on public.certificates (no);
create index if not exists audit_at_idx on public.audit (at desc);

alter table public.users enable row level security;
alter table public.groups enable row level security;
alter table public.sessions enable row level security;
alter table public.progress enable row level security;
alter table public.attendance enable row level security;
alter table public.homework enable row level security;
alter table public.notes enable row level security;
alter table public.records enable row level security;
alter table public.certificates enable row level security;
alter table public.audit enable row level security;
alter table public.login_fails enable row level security;
-- Intentionally no policies: only the service role (Edge Function) can read/write.
revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
