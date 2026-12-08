import { useMemo, useState } from 'react';
import {
  LIBRARY_CATEGORIES,
  LIBRARY_CATEGORY_FILTER_LABELS,
  LIBRARY_CATEGORY_LABELS,
  filterLibraryFiles,
  formatFileSize,
  type LibraryCategory,
} from '../../domain/libraryValidation';
import type { LibraryFileInput } from '../../domain/validation';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GroupedCard } from '../../components/ui/GroupedCard';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { TextButton } from '../../components/ui/TextButton';
import type { SubjectRecord } from '../content/api';
import { useSubjects } from '../content/useContent';
import { useMyExam } from '../exam/useExam';
import { getSignedPdfUrl, type LibraryFileRecord } from './api';
import { UploadPdfModal } from './UploadPdfModal';
import {
  useDeleteLibraryPdf,
  useLibraryFiles,
  useUploadLibraryPdf,
} from './useLibrary';

const FILTER_OPTIONS: ReadonlyArray<LibraryCategory | 'all'> = [
  'all',
  ...LIBRARY_CATEGORIES,
];

export function LibraryPage() {
  const examQuery = useMyExam();
  const exam = examQuery.data ?? null;
  const subjectsQuery = useSubjects(exam?.id);
  const filesQuery = useLibraryFiles();
  const uploadMutation = useUploadLibraryPdf();
  const deleteMutation = useDeleteLibraryPdf();

  const [uploadOpen, setUploadOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    LibraryCategory | 'all'
  >('all');
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [fileToDelete, setFileToDelete] = useState<LibraryFileRecord | null>(
    null,
  );

  const subjects = subjectsQuery.data ?? [];
  const files = filesQuery.data ?? [];

  const subjectsById = useMemo(() => {
    const map = new Map<string, SubjectRecord>();
    for (const subject of subjects) {
      map.set(subject.id, subject);
    }
    return map;
  }, [subjects]);

  const filteredFiles = useMemo(
    () =>
      filterLibraryFiles(files, {
        query: searchQuery,
        category: selectedCategory,
        subjectId: 'all',
      }),
    [files, searchQuery, selectedCategory],
  );

  if (examQuery.isLoading || subjectsQuery.isLoading || filesQuery.isLoading) {
    return (
      <div>
        <PageHeader title="Biblioteca" />
        <LoadingState message="Carregando seus PDFs..." />
      </div>
    );
  }

  const loadError = examQuery.error ?? subjectsQuery.error ?? filesQuery.error;
  if (loadError) {
    return (
      <div>
        <PageHeader title="Biblioteca" />
        <ErrorState
          message={loadError.message}
          onRetry={() => {
            void examQuery.refetch();
            void subjectsQuery.refetch();
            void filesQuery.refetch();
          }}
        />
      </div>
    );
  }

  async function handleUpload(file: File, metadata: LibraryFileInput) {
    setActionError(null);
    await uploadMutation.mutateAsync({ file, metadata });
    setUploadOpen(false);
  }

  async function handleOpenPdf(record: LibraryFileRecord) {
    setActionError(null);
    setOpeningId(record.id);

    try {
      const signedUrl = await getSignedPdfUrl(record.storage_path);
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Não foi possível abrir este PDF agora.',
      );
    } finally {
      setOpeningId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!fileToDelete) {
      return;
    }

    setActionError(null);
    try {
      await deleteMutation.mutateAsync({
        id: fileToDelete.id,
        storage_path: fileToDelete.storage_path,
      });
      setFileToDelete(null);
    } catch (error) {
      setFileToDelete(null);
      setActionError(
        error instanceof Error
          ? error.message
          : 'Não foi possível excluir este PDF.',
      );
    }
  }

  const hasFilters = searchQuery.trim().length > 0 || selectedCategory !== 'all';

  return (
    <div>
      <PageHeader title="Biblioteca" />

      <div className="mb-5 px-1">
        <TextButton
          onClick={() => {
            setActionError(null);
            setUploadOpen(true);
          }}
          className="min-h-[44px] text-[15px] font-medium"
        >
          + Adicionar PDF
        </TextButton>
      </div>

      {files.length > 0 ? (
        <>
          <div className="mb-4 overflow-hidden rounded-group bg-surface px-4">
            <label htmlFor="library-search" className="sr-only">
              Buscar PDF pelo título
            </label>
            <input
              id="library-search"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar por título..."
              className="min-h-[44px] w-full bg-transparent text-[15px] font-normal text-ink placeholder:text-secondary focus:outline-none"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filtrar por categoria"
            className="mb-6 flex flex-wrap gap-2"
          >
            {FILTER_OPTIONS.map((option) => {
              const active = selectedCategory === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(option)}
                  className={`min-h-[34px] rounded-full border-[0.5px] px-3.5 text-[13px] font-normal transition-colors ${
                    active
                      ? 'border-accent bg-accent text-white'
                      : 'border-hairline bg-surface text-ink hover:bg-pressed'
                  }`}
                >
                  {LIBRARY_CATEGORY_FILTER_LABELS[option]}
                </button>
              );
            })}
          </div>
        </>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="mb-5 flex items-start justify-between gap-3 rounded-group bg-surface px-4 py-3"
        >
          <p className="text-[14px] font-normal leading-relaxed text-signal-red">
            {actionError}
          </p>
          <TextButton
            variant="secondary"
            className="shrink-0 text-[13px]"
            onClick={() => setActionError(null)}
          >
            Fechar
          </TextButton>
        </div>
      ) : null}

      {files.length === 0 ? (
        <EmptyState
          heading="Nenhum PDF na biblioteca ainda"
          description="Toque em + Adicionar PDF para guardar provas antigas, gabaritos, editais e resumos com segurança."
        />
      ) : filteredFiles.length === 0 && hasFilters ? (
        <EmptyState
          heading="Nenhum PDF encontrado"
          description="Tente limpar a busca ou escolher outra categoria."
        />
      ) : (
        <GroupedCard title={`Arquivos (${filteredFiles.length})`}>
          {filteredFiles.map((file, index) => {
            const isLast = index === filteredFiles.length - 1;
            const subject = file.subject_id
              ? (subjectsById.get(file.subject_id) ?? null)
              : null;
            const isOpening = openingId === file.id;

            return (
              <div key={file.id}>
                <div className="flex items-start justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-normal leading-snug text-ink">
                      {file.title}
                    </p>

                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] font-normal text-secondary">
                      <span className="rounded-[6px] bg-canvas px-2 py-0.5 text-[12px] text-ink">
                        {LIBRARY_CATEGORY_LABELS[file.category]}
                      </span>

                      {subject ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: subject.color }}
                          />
                          <span>{subject.name}</span>
                        </span>
                      ) : null}

                      {file.exam_year ? (
                        <span className="tabular-nums">{file.exam_year}</span>
                      ) : null}

                      <span className="tabular-nums">
                        {formatFileSize(file.file_size_bytes)}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <TextButton
                      disabled={isOpening}
                      onClick={() => void handleOpenPdf(file)}
                      className="min-h-[44px] px-1 text-[14px] font-medium"
                    >
                      {isOpening ? 'Abrindo...' : 'Abrir'}
                    </TextButton>

                    <TextButton
                      variant="destructive"
                      onClick={() => setFileToDelete(file)}
                      className="min-h-[44px] px-1 text-[14px]"
                    >
                      Excluir
                    </TextButton>
                  </div>
                </div>

                {!isLast ? (
                  <div
                    aria-hidden="true"
                    className="ml-4 h-[0.5px] bg-hairline"
                  />
                ) : null}
              </div>
            );
          })}
        </GroupedCard>
      )}

      <UploadPdfModal
        open={uploadOpen}
        subjects={subjects}
        busy={uploadMutation.isPending}
        onClose={() => setUploadOpen(false)}
        onUpload={handleUpload}
      />

      <ConfirmDialog
        open={fileToDelete !== null}
        title="Excluir PDF?"
        description={
          fileToDelete
            ? `Tem certeza que deseja excluir "${fileToDelete.title}"? O arquivo será removido do seu armazenamento.`
            : ''
        }
        confirmLabel="Excluir"
        destructive
        busy={deleteMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setFileToDelete(null)}
      />
    </div>
  );
}
