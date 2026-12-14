-- Schema inițială Calfa. Aplicația citește și scrie doar de pe server, cu cheia
-- service role; RLS e activ fără politici, deci cheia publică nu vede nimic.

create extension if not exists pgcrypto;

create table clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null check (kind in ('persoana', 'firma')),
  phone text not null,
  email text,
  address text not null,
  city text not null,
  notes text,
  created_at timestamptz not null default now()
);

create table jobs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients (id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null check (category in ('electrica', 'sanitara', 'termica', 'mentenanta')),
  status text not null default 'cerere_noua'
    check (status in ('cerere_noua', 'programata', 'in_lucru', 'finalizata', 'anulata')),
  scheduled_at timestamptz,
  address text not null default '',
  technician text,
  estimate_ron numeric(12, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index jobs_client_idx on jobs (client_id);
create index jobs_scheduled_idx on jobs (scheduled_at);

create table invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  client_id uuid not null references clients (id) on delete cascade,
  job_id uuid references jobs (id) on delete set null,
  amount_ron numeric(12, 2) not null,
  issued_at timestamptz not null default now(),
  due_at timestamptz not null,
  paid_at timestamptz
);
create index invoices_client_idx on invoices (client_id);

create table drafts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients (id) on delete cascade,
  job_id uuid references jobs (id) on delete set null,
  invoice_id uuid references invoices (id) on delete set null,
  channel text not null check (channel in ('whatsapp', 'sms', 'email')),
  body text not null,
  reason text not null default '',
  status text not null default 'in_asteptare'
    check (status in ('in_asteptare', 'aprobata', 'respinsa')),
  created_by text not null default 'asistent' check (created_by in ('asistent', 'utilizator')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index drafts_status_idx on drafts (status);

create table activity (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  text text not null,
  client_id uuid references clients (id) on delete set null,
  created_at timestamptz not null default now()
);
create index activity_created_idx on activity (created_at desc);

create table routines (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  instruction text not null,
  schedule text not null,
  enabled boolean not null default true,
  last_run_at timestamptz,
  last_result text,
  created_at timestamptz not null default now()
);

alter table clients enable row level security;
alter table jobs enable row level security;
alter table invoices enable row level security;
alter table drafts enable row level security;
alter table activity enable row level security;
alter table routines enable row level security;
