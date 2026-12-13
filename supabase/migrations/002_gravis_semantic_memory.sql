-- GRAVIS semantic memory and provenance-aware knowledge graph.
-- Apply only after the user explicitly connects a Supabase project.
-- Inserts require an explicit per-record consent timestamp; no background
-- personal-data ingestion is enabled by this migration.

create extension if not exists vector with schema extensions;

create table if not exists public.gravis_memory_chunks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  embedding extensions.vector(1536),
  embedding_model text,
  source_type text not null,
  source_label text not null,
  source_uri text,
  source_hash text,
  provenance jsonb not null default '{}'::jsonb,
  explicit_consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, source_hash)
);

create index if not exists gravis_memory_chunks_user_created_idx
  on public.gravis_memory_chunks (user_id, created_at desc);

create table if not exists public.gravis_knowledge_entities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null,
  canonical_name text not null,
  attributes jsonb not null default '{}'::jsonb,
  provenance jsonb not null default '{}'::jsonb,
  explicit_consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, entity_type, canonical_name)
);

create table if not exists public.gravis_knowledge_relations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  from_entity_id uuid not null,
  to_entity_id uuid not null,
  relation_type text not null,
  confidence numeric(5,4) check (confidence between 0 and 1),
  provenance jsonb not null default '{}'::jsonb,
  explicit_consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint gravis_relation_from_same_user
    foreign key (from_entity_id, user_id)
    references public.gravis_knowledge_entities (id, user_id) on delete cascade,
  constraint gravis_relation_to_same_user
    foreign key (to_entity_id, user_id)
    references public.gravis_knowledge_entities (id, user_id) on delete cascade,
  constraint gravis_relation_no_self_link check (from_entity_id <> to_entity_id)
);

create index if not exists gravis_knowledge_entities_user_name_idx
  on public.gravis_knowledge_entities (user_id, canonical_name);

create index if not exists gravis_knowledge_relations_user_from_idx
  on public.gravis_knowledge_relations (user_id, from_entity_id);

create index if not exists gravis_knowledge_relations_user_to_idx
  on public.gravis_knowledge_relations (user_id, to_entity_id);

alter table public.gravis_memory_chunks enable row level security;
alter table public.gravis_knowledge_entities enable row level security;
alter table public.gravis_knowledge_relations enable row level security;

drop policy if exists "Users manage their own GRAVIS memory chunks" on public.gravis_memory_chunks;
create policy "Users manage their own GRAVIS memory chunks"
  on public.gravis_memory_chunks for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and explicit_consent_at is not null);

drop policy if exists "Users manage their own GRAVIS knowledge entities" on public.gravis_knowledge_entities;
create policy "Users manage their own GRAVIS knowledge entities"
  on public.gravis_knowledge_entities for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and explicit_consent_at is not null);

drop policy if exists "Users manage their own GRAVIS knowledge relations" on public.gravis_knowledge_relations;
create policy "Users manage their own GRAVIS knowledge relations"
  on public.gravis_knowledge_relations for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and explicit_consent_at is not null);

grant select, insert, update, delete on public.gravis_memory_chunks to authenticated;
grant select, insert, update, delete on public.gravis_knowledge_entities to authenticated;
grant select, insert, update, delete on public.gravis_knowledge_relations to authenticated;
