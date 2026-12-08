-- OmniStudy — Migração Dia 4 (0003_plan_items.sql)
-- Define a tabela plan_items para planejamento semanal salvo e quadro Kanban.
-- Idempotente: substitui a tabela vazia da migração 0001 (identificada pela coluna
-- antiga kanban_status) e preserva os dados se executada novamente depois.

begin;

-- Remove a versão inicial não utilizada (0001_base.sql) apenas se ela ainda existir.
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'plan_items'
      and column_name = 'kanban_status'
  ) then
    drop table public.plan_items;
  end if;
end;
$$;

create table if not exists public.plan_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week_start date not null,
  planned_date date not null,
  -- subject_id é obrigatório para estudo/redação e opcional para simulado/revisão geral
  subject_id uuid references public.subjects(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  planned_minutes integer not null check (planned_minutes > 0 and planned_minutes <= 960),
  status text not null default 'pendente'
    check (status in ('pendente', 'em_andamento', 'concluido')),
  kind text not null default 'estudo'
    check (kind in ('estudo', 'redacao', 'simulado', 'revisao')),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  constraint plan_items_subject_required_check
    check (subject_id is not null or kind in ('simulado', 'revisao'))
);

create index if not exists idx_plan_items_user_week_start
  on public.plan_items (user_id, week_start);

create index if not exists idx_plan_items_user_planned_date
  on public.plan_items (user_id, planned_date);

alter table public.plan_items enable row level security;

drop policy if exists "plan_items_select_own" on public.plan_items;
create policy "plan_items_select_own"
  on public.plan_items for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "plan_items_insert_own" on public.plan_items;
create policy "plan_items_insert_own"
  on public.plan_items for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "plan_items_update_own" on public.plan_items;
create policy "plan_items_update_own"
  on public.plan_items for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "plan_items_delete_own" on public.plan_items;
create policy "plan_items_delete_own"
  on public.plan_items for delete
  to authenticated
  using ((select auth.uid()) = user_id);

commit;
