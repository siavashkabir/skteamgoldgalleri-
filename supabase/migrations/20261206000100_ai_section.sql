-- AI section storage for the multi-tenant panel.
-- Every AI setting lives in Supabase (Postgres) and is read/written by the
-- server-side service-role client only, so row level security stays closed.

create table if not exists public.ai_providers (
  tenant_id text not null,
  provider text not null,
  model text not null default '',
  api_key text not null default '',
  base_url text not null default '',
  enabled boolean not null default true,
  priority integer not null default 0,
  updated_at timestamptz not null default now(),
  constraint ai_providers_pkey primary key (tenant_id, provider)
);

create table if not exists public.ai_section_models (
  tenant_id text not null,
  section text not null,
  provider text not null,
  model text not null,
  updated_at timestamptz not null default now(),
  constraint ai_section_models_pkey primary key (tenant_id, section)
);

create table if not exists public.ai_personas (
  tenant_id text primary key,
  mode text not null default 'site',
  allowed_topics text not null default '',
  custom_prompt text not null default '',
  updated_at timestamptz not null default now(),
  constraint ai_personas_mode_check check (mode in ('site', 'secretary', 'general'))
);

create index if not exists ai_providers_tenant_idx on public.ai_providers (tenant_id);
create index if not exists ai_section_models_tenant_idx on public.ai_section_models (tenant_id);

alter table public.ai_providers enable row level security;
alter table public.ai_section_models enable row level security;
alter table public.ai_personas enable row level security;

comment on table public.ai_providers is 'Per-tenant AI provider keys and models (service role only).';
comment on table public.ai_section_models is 'Preferred AI model per tenant and content section.';
comment on table public.ai_personas is 'Assistant persona of each tenant.';
