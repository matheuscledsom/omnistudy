-- OmniStudy — Migração inicial (0001_base.sql)
-- Cria as 7 tabelas base com user_id, created_at, índices e RLS por usuário.
-- Regra do projeto: nunca editar migrações antigas após aplicar no banco.

begin;

-- ============================================================================
-- 1. EXAMS (provas / objetivos)
-- ============================================================================
create table public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  exam_date date, -- nulo significa "a definir"
  daily_hours numeric(4,2) check (daily_hours is null or (daily_hours >= 0 and daily_hours <= 24)),
  target_course text,
  created_at timestamptz not null default now()
);

create index idx_exams_user_id on public.exams (user_id);

alter table public.exams enable row level security;

create policy "exams_select_own"
  on public.exams for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "exams_insert_own"
  on public.exams for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "exams_update_own"
  on public.exams for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "exams_delete_own"
  on public.exams for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 2. SUBJECTS (matérias)
-- ============================================================================
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  name text not null,
  color text not null,
  weight numeric(5,2) check (weight is null or weight > 0),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

create index idx_subjects_user_exam on public.subjects (user_id, exam_id, position);

alter table public.subjects enable row level security;

create policy "subjects_select_own"
  on public.subjects for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "subjects_insert_own"
  on public.subjects for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "subjects_update_own"
  on public.subjects for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "subjects_delete_own"
  on public.subjects for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 3. TOPICS (assuntos de cada matéria)
-- ============================================================================
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title text not null,
  position integer not null default 0 check (position >= 0),
  status text not null default 'nao_iniciado'
    check (status in ('nao_iniciado', 'estudado', 'revisado', 'dominado')),
  incidence text
    check (incidence is null or incidence in ('alta', 'media', 'baixa')),
  incidence_source text
    check (incidence_source is null or incidence_source in ('provas', 'manual')),
  created_at timestamptz not null default now()
);

create index idx_topics_user_subject on public.topics (user_id, subject_id, position);

alter table public.topics enable row level security;

create policy "topics_select_own"
  on public.topics for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "topics_insert_own"
  on public.topics for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "topics_update_own"
  on public.topics for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "topics_delete_own"
  on public.topics for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 4. PLAN_ITEMS (planejamento semanal)
-- ============================================================================
create table public.plan_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  week_start date not null,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  kanban_status text not null default 'iniciado'
    check (kanban_status in ('iniciado', 'revisar', 'finalizado')),
  study_type text
    check (study_type is null or study_type in ('questoes', 'aula', 'leitura')),
  created_at timestamptz not null default now()
);

create index idx_plan_items_user_week on public.plan_items (user_id, week_start, day_of_week);
create index idx_plan_items_topic_id on public.plan_items (topic_id);

alter table public.plan_items enable row level security;

create policy "plan_items_select_own"
  on public.plan_items for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "plan_items_insert_own"
  on public.plan_items for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "plan_items_update_own"
  on public.plan_items for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "plan_items_delete_own"
  on public.plan_items for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 5. STUDY_LOGS (registros de estudo e questões)
-- ============================================================================
create table public.study_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  logged_on date not null default current_date,
  minutes integer not null default 0 check (minutes >= 0),
  questions_total integer not null default 0 check (questions_total >= 0),
  questions_wrong integer not null default 0
    check (questions_wrong >= 0 and questions_wrong <= questions_total),
  created_at timestamptz not null default now()
);

create index idx_study_logs_user_date on public.study_logs (user_id, logged_on desc);
create index idx_study_logs_subject_id on public.study_logs (subject_id);
create index idx_study_logs_topic_id on public.study_logs (topic_id);

alter table public.study_logs enable row level security;

create policy "study_logs_select_own"
  on public.study_logs for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "study_logs_insert_own"
  on public.study_logs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "study_logs_update_own"
  on public.study_logs for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "study_logs_delete_own"
  on public.study_logs for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 6. REVIEWS (revisões espaçadas de 1, 7 e 30 dias)
-- ============================================================================
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  due_on date not null,
  interval_days smallint not null check (interval_days in (1, 7, 30)),
  done_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_reviews_user_due on public.reviews (user_id, due_on);
create index idx_reviews_topic_id on public.reviews (topic_id);

alter table public.reviews enable row level security;

create policy "reviews_select_own"
  on public.reviews for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "reviews_insert_own"
  on public.reviews for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "reviews_update_own"
  on public.reviews for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "reviews_delete_own"
  on public.reviews for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 7. ERROR_NOTES (caderno de erros)
-- ============================================================================
create table public.error_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  category text not null,
  note text not null,
  created_at timestamptz not null default now()
);

create index idx_error_notes_user_topic on public.error_notes (user_id, topic_id);

alter table public.error_notes enable row level security;

create policy "error_notes_select_own"
  on public.error_notes for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "error_notes_insert_own"
  on public.error_notes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "error_notes_update_own"
  on public.error_notes for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "error_notes_delete_own"
  on public.error_notes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

commit;
