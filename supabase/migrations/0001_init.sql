-- Schema Atelier. Aplicația scrie și citește doar de pe server, cu cheia
-- service role; RLS e activ fără politici, deci cheia publică nu vede nimic.

create extension if not exists pgcrypto;

create table agents (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  published boolean not null default false,
  config jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table inbox_items (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references agents (id) on delete cascade,
  kind text not null check (kind in ('cerere', 'predare', 'ciorna')),
  status text not null default 'nou' check (status in ('nou', 'rezolvat', 'aprobat', 'respins')),
  title text not null,
  fields jsonb not null default '{}'::jsonb,
  body text,
  source text not null check (source in ('test', 'public')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index inbox_items_created_idx on inbox_items (created_at desc);

create table agent_notes (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references agents (id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);
create index agent_notes_agent_idx on agent_notes (agent_id);

alter table agents enable row level security;
alter table inbox_items enable row level security;
alter table agent_notes enable row level security;
