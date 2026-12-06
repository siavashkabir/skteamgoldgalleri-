-- AI Studio: master-admin control center for the AI section.
-- Everything lives in Supabase Postgres and is reachable only with the
-- service-role key, so row level security denies anonymous access.

create table if not exists public.ai_studio_settings (
  scope text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_agents (
  id uuid primary key default gen_random_uuid(),
  scope text not null default 'master',
  section text not null,
  provider text not null default 'groq',
  model text not null default '',
  tier text not null default 'free' check (tier in ('free', 'paid', 'all')),
  temperature numeric(3, 2) not null default 0.60,
  persona_prompt text not null default '',
  duties text not null default '',
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (scope, section)
);

create table if not exists public.ai_change_sets (
  id uuid primary key default gen_random_uuid(),
  scope text not null default 'master',
  tenant_id text,
  kind text not null,
  title text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'rolled_back')),
  payload jsonb not null default '{}'::jsonb,
  previous jsonb,
  summary text not null default '',
  created_by text not null default '',
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  rolled_back_at timestamptz
);

create table if not exists public.ai_media_assets (
  id uuid primary key default gen_random_uuid(),
  scope text not null default 'master',
  tenant_id text,
  kind text not null,
  prompt text not null default '',
  url text not null default '',
  storage_path text not null default '',
  provider text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.ai_model_catalog (
  id text primary key,
  provider text not null,
  label text not null,
  tier text not null default 'free' check (tier in ('free', 'paid')),
  synced_at timestamptz not null default now()
);

create index if not exists ai_change_sets_scope_created_idx
  on public.ai_change_sets (scope, created_at desc);
create index if not exists ai_change_sets_status_idx
  on public.ai_change_sets (tenant_id, status);
create index if not exists ai_media_assets_scope_idx
  on public.ai_media_assets (scope, kind, created_at desc);
create index if not exists ai_agents_scope_idx on public.ai_agents (scope);

alter table public.ai_personas add column if not exists duties text not null default '';
alter table public.ai_personas add column if not exists display_name text not null default '';

alter table public.ai_studio_settings enable row level security;
alter table public.ai_agents enable row level security;
alter table public.ai_change_sets enable row level security;
alter table public.ai_media_assets enable row level security;
alter table public.ai_model_catalog enable row level security;

insert into public.ai_model_catalog (id, provider, label, tier)
values
  ('llama-3.3-70b-versatile', 'groq', 'Llama 3.3 70B (Groq)', 'free'),
  ('gemini-2.0-flash', 'google', 'Gemini 2.0 Flash', 'free'),
  ('mistral-small-latest', 'mistral', 'Mistral Small', 'free'),
  ('deepseek-chat', 'deepseek', 'DeepSeek Chat', 'free'),
  ('openai/gpt-4o-mini', 'openrouter', 'GPT-4o mini (OpenRouter)', 'free'),
  ('gpt-4o-mini', 'openai', 'GPT-4o mini', 'paid'),
  ('claude-3-7-sonnet-latest', 'anthropic', 'Claude 3.7 Sonnet', 'paid')
on conflict (id) do nothing;
