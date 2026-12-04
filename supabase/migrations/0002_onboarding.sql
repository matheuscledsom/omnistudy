-- OmniStudy — Migração Dia 2 (0002_onboarding.sql)
-- Ajusta exams, subjects e topics para onboarding, estrutura do ENEM e controle de progresso.
-- Idempotente onde possível; não toca em nada fora das tabelas do OmniStudy.

begin;

-- ============================================================================
-- 1. EXAMS: uma prova por usuário, area_weights (jsonb) e daily_hours (0.5 a 16)
-- ============================================================================
drop index if exists public.idx_exams_user_id;

create unique index if not exists uq_exams_user_id
  on public.exams (user_id);

alter table public.exams
  add column if not exists area_weights jsonb;

alter table public.exams
  drop constraint if exists exams_area_weights_object_check;

alter table public.exams
  add constraint exams_area_weights_object_check
  check (area_weights is null or jsonb_typeof(area_weights) = 'object');

alter table public.exams
  drop constraint if exists exams_daily_hours_check;

alter table public.exams
  drop constraint if exists exams_daily_hours_range_check;

alter table public.exams
  add constraint exams_daily_hours_range_check
  check (daily_hours is null or (daily_hours >= 0.5 and daily_hours <= 16));

-- ============================================================================
-- 2. SUBJECTS: area obrigatória (5 áreas do ENEM) e unicidade por prova + nome
-- ============================================================================
alter table public.subjects
  add column if not exists area text;

alter table public.subjects
  alter column area set not null;

alter table public.subjects
  drop constraint if exists subjects_area_check;

alter table public.subjects
  add constraint subjects_area_check
  check (area in ('linguagens', 'humanas', 'natureza', 'matematica', 'redacao'));

create unique index if not exists uq_subjects_exam_lower_name
  on public.subjects (exam_id, lower(name));

-- ============================================================================
-- 3. TOPICS: unicidade por disciplina + título e status_changed_at com gatilho
-- ============================================================================
create unique index if not exists uq_topics_subject_lower_title
  on public.topics (subject_id, lower(title));

alter table public.topics
  add column if not exists status_changed_at timestamptz not null default now();

create or replace function public.omnistudy_update_topic_status_changed_at()
returns trigger
language plpgsql
as $$
begin
  if new.status is distinct from old.status then
    new.status_changed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_topics_status_changed_at on public.topics;

create trigger trg_topics_status_changed_at
  before update on public.topics
  for each row
  when (new.status is distinct from old.status)
  execute function public.omnistudy_update_topic_status_changed_at();

commit;
