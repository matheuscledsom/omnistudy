-- OmniStudy — Migração Dia 6 (0005_library.sql)
-- Cria a tabela library_files, configura o bucket privado 'omnistudy-pdfs'
-- e aplica políticas de RLS no banco e no Storage por usuário.

begin;

-- ============================================================================
-- 1. TABELA LIBRARY_FILES
-- ============================================================================
create table if not exists public.library_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  category text not null
    check (category in ('prova', 'gabarito', 'edital', 'apostila', 'resumo', 'outro')),
  subject_id uuid references public.subjects(id) on delete set null,
  exam_year integer
    check (exam_year is null or (exam_year >= 1998 and exam_year <= 2035)),
  storage_path text not null unique,
  file_size_bytes bigint not null check (file_size_bytes > 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_library_files_user_category
  on public.library_files (user_id, category);

create index if not exists idx_library_files_user_created_at
  on public.library_files (user_id, created_at desc);

alter table public.library_files enable row level security;

drop policy if exists "library_files_select_own" on public.library_files;
create policy "library_files_select_own"
  on public.library_files for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "library_files_insert_own" on public.library_files;
create policy "library_files_insert_own"
  on public.library_files for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "library_files_update_own" on public.library_files;
create policy "library_files_update_own"
  on public.library_files for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "library_files_delete_own" on public.library_files;
create policy "library_files_delete_own"
  on public.library_files for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 2. BUCKET PRIVADO 'omnistudy-pdfs' (apenas PDF, limite de 50 MB)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'omnistudy-pdfs',
  'omnistudy-pdfs',
  false,
  52428800, -- 50 * 1024 * 1024 bytes
  array['application/pdf']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ============================================================================
-- 3. RLS EM STORAGE.OBJECTS (cada usuário só acessa a pasta <auth.uid()>/...)
-- ============================================================================
drop policy if exists "omnistudy_pdfs_select_own" on storage.objects;
create policy "omnistudy_pdfs_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'omnistudy-pdfs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "omnistudy_pdfs_insert_own" on storage.objects;
create policy "omnistudy_pdfs_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'omnistudy-pdfs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "omnistudy_pdfs_update_own" on storage.objects;
create policy "omnistudy_pdfs_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'omnistudy-pdfs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'omnistudy-pdfs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "omnistudy_pdfs_delete_own" on storage.objects;
create policy "omnistudy_pdfs_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'omnistudy-pdfs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

commit;
