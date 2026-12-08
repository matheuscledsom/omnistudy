-- OmniStudy — Migração Dia 5 (0004_study_logs.sql)
-- Define a tabela study_logs para sessões de estudo (cronômetro e registro manual),
-- questões resolvidas e vínculo opcional com blocos do planejamento (plan_items).
-- Idempotente: substitui a tabela vazia inicial (0001_base.sql, coluna logged_on)
-- e preserva os dados caso seja executada novamente depois.

begin;

-- Remove a versão inicial não utilizada (0001_base.sql) apenas se ainda existir.
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'study_logs'
      and column_name = 'logged_on'
  ) then
    drop table public.study_logs;
  end if;
end;
$$;

create table if not exists public.study_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  studied_date date not null,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  plan_item_id uuid references public.plan_items(id) on delete set null,
  duration_minutes integer not null check (duration_minutes >= 1 and duration_minutes <= 960),
  questions_total integer not null default 0 check (questions_total >= 0),
  questions_correct integer not null default 0
    check (questions_correct >= 0 and questions_correct <= questions_total),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_study_logs_user_studied_date
  on public.study_logs (user_id, studied_date desc);

create index if not exists idx_study_logs_user_subject_id
  on public.study_logs (user_id, subject_id);

alter table public.study_logs enable row level security;

drop policy if exists "study_logs_select_own" on public.study_logs;
create policy "study_logs_select_own"
  on public.study_logs for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "study_logs_insert_own" on public.study_logs;
create policy "study_logs_insert_own"
  on public.study_logs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "study_logs_update_own" on public.study_logs;
create policy "study_logs_update_own"
  on public.study_logs for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "study_logs_delete_own" on public.study_logs;
create policy "study_logs_delete_own"
  on public.study_logs for delete
  to authenticated
  using ((select auth.uid()) = user_id);

commit;
