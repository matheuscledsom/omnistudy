import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { ENEM_AREAS } from '../../domain/enemStructure';
import {
  LIBRARY_CATEGORIES,
  LIBRARY_CATEGORY_LABELS,
  formatFileSize,
  suggestTitleFromFileName,
  validatePdfFile,
  type LibraryCategory,
} from '../../domain/libraryValidation';
import {
  firstZodError,
  libraryFileInputSchema,
  type LibraryFileInput,
} from '../../domain/validation';
import { GroupedCard, GroupedRow } from '../../components/ui/GroupedCard';
import { IconClose } from '../../components/ui/Icons';
import { TextButton } from '../../components/ui/TextButton';
import type { SubjectRecord } from '../content/api';

interface UploadPdfModalProps {
  open: boolean;
  subjects: readonly SubjectRecord[];
  busy: boolean;
  onClose: () => void;
  onUpload: (file: File, metadata: LibraryFileInput) => Promise<void>;
}

export function UploadPdfModal({
  open,
  subjects,
  busy,
  onClose,
  onUpload,
}: UploadPdfModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<LibraryCategory>('prova');
  const [subjectId, setSubjectId] = useState('');
  const [examYearText, setExamYearText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setSelectedFile(null);
    setTitle('');
    setCategory('prova');
    setSubjectId('');
    setExamYearText('');
    setErrorMessage(null);
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, busy, onClose]);

  if (!open) {
    return null;
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setErrorMessage(null);
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const check = validatePdfFile({
      name: file.name,
      type: file.type,
      sizeBytes: file.size,
    });

    if (!check.valid) {
      setSelectedFile(null);
      setErrorMessage(check.error);
      event.target.value = '';
      return;
    }

    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(suggestTitleFromFileName(file.name));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!selectedFile) {
      setErrorMessage('Escolha um arquivo PDF antes de enviar.');
      return;
    }

    const fileCheck = validatePdfFile({
      name: selectedFile.name,
      type: selectedFile.type,
      sizeBytes: selectedFile.size,
    });
    if (!fileCheck.valid) {
      setErrorMessage(fileCheck.error);
      return;
    }

    let parsedYear: number | null = null;
    if (examYearText.trim()) {
      const yearNum = Number(examYearText.trim());
      if (!Number.isInteger(yearNum)) {
        setErrorMessage('Informe o ano da prova com 4 dígitos (ex.: 2024).');
        return;
      }
      parsedYear = yearNum;
    }

    const parsedMeta = libraryFileInputSchema.safeParse({
      title,
      category,
      subject_id: subjectId || null,
      exam_year: parsedYear,
    });

    if (!parsedMeta.success) {
      setErrorMessage(firstZodError(parsedMeta.error));
      return;
    }

    try {
      await onUpload(selectedFile, parsedMeta.data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível enviar este PDF agora.',
      );
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-pdf-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
    >
      <button
        type="button"
        aria-label="Fechar envio de PDF"
        disabled={busy}
        onClick={onClose}
        className="absolute inset-0 bg-black/45"
      />

      <div className="pb-safe relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[14px] border-t-[0.5px] border-hairline bg-canvas px-4 pt-4 pb-6 sm:rounded-[14px] sm:border-[0.5px]">
        <div className="mb-4 flex items-center justify-between px-1">
          <h2
            id="upload-pdf-modal-title"
            className="text-[22px] font-light tracking-tight text-ink"
          >
            Adicionar PDF
          </h2>
          <button
            type="button"
            aria-label="Fechar"
            disabled={busy}
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center text-secondary hover:text-ink"
          >
            <IconClose className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <GroupedCard
            title="Arquivo"
            footer="Apenas arquivos PDF (.pdf) de até 50 MB."
          >
            <div className="px-4 py-3.5">
              <label
                htmlFor="pdf-file-input"
                className="block text-[14px] font-normal text-secondary"
              >
                Selecione o PDF no seu aparelho
              </label>
              <input
                id="pdf-file-input"
                type="file"
                accept="application/pdf,.pdf"
                disabled={busy}
                onChange={handleFileChange}
                className="mt-2 block w-full text-[14px] font-normal text-ink file:mr-3 file:rounded-[8px] file:border-0 file:bg-canvas file:px-3 file:py-1.5 file:text-[14px] file:font-normal file:text-accent"
              />
              {selectedFile ? (
                <p className="mt-2 text-[13px] font-normal text-secondary">
                  Selecionado: {selectedFile.name} (
                  {formatFileSize(selectedFile.size)})
                </p>
              ) : null}
            </div>
          </GroupedCard>

          <GroupedCard title="Detalhes">
            <GroupedRow showDivider>
              <label
                htmlFor="pdf-title-input"
                className="w-24 shrink-0 text-[15px] font-normal text-ink"
              >
                Título
              </label>
              <input
                id="pdf-title-input"
                type="text"
                maxLength={160}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Ex.: Prova ENEM 2024 - Dia 1"
                disabled={busy}
                className="w-full bg-transparent text-right text-[15px] font-normal text-ink placeholder:text-secondary focus:outline-none"
              />
            </GroupedRow>

            <GroupedRow showDivider>
              <label
                htmlFor="pdf-category-select"
                className="w-24 shrink-0 text-[15px] font-normal text-ink"
              >
                Categoria
              </label>
              <select
                id="pdf-category-select"
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value as LibraryCategory)
                }
                disabled={busy}
                className="w-full bg-transparent text-right text-[15px] font-normal text-ink focus:outline-none"
              >
                {LIBRARY_CATEGORIES.map((item) => (
                  <option
                    key={item}
                    value={item}
                    className="bg-surface text-ink"
                  >
                    {LIBRARY_CATEGORY_LABELS[item]}
                  </option>
                ))}
              </select>
            </GroupedRow>

            <GroupedRow showDivider>
              <label
                htmlFor="pdf-subject-select"
                className="w-24 shrink-0 text-[15px] font-normal text-ink"
              >
                Disciplina
              </label>
              <select
                id="pdf-subject-select"
                value={subjectId}
                onChange={(event) => setSubjectId(event.target.value)}
                disabled={busy}
                className="w-full bg-transparent text-right text-[15px] font-normal text-ink focus:outline-none"
              >
                <option value="" className="bg-surface text-ink">
                  Opcional
                </option>
                {ENEM_AREAS.map((area) => {
                  const items = subjects.filter((s) => s.area === area.key);
                  if (items.length === 0) {
                    return null;
                  }
                  return (
                    <optgroup key={area.key} label={area.label}>
                      {items.map((subject) => (
                        <option
                          key={subject.id}
                          value={subject.id}
                          className="bg-surface text-ink"
                        >
                          {subject.name}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </GroupedRow>

            <GroupedRow>
              <label
                htmlFor="pdf-year-input"
                className="w-32 shrink-0 text-[15px] font-normal text-ink"
              >
                Ano da prova
              </label>
              <input
                id="pdf-year-input"
                type="number"
                inputMode="numeric"
                min={1998}
                max={2035}
                value={examYearText}
                onChange={(event) => setExamYearText(event.target.value)}
                placeholder="Opcional"
                disabled={busy}
                className="w-28 bg-transparent text-right text-[15px] font-normal tabular-nums text-ink placeholder:text-secondary focus:outline-none"
              />
            </GroupedRow>
          </GroupedCard>

          {errorMessage ? (
            <p
              role="alert"
              className="mb-4 px-1 text-[14px] font-normal leading-relaxed text-signal-red"
            >
              {errorMessage}
            </p>
          ) : null}

          <div className="overflow-hidden rounded-group bg-surface">
            <TextButton
              type="submit"
              disabled={busy}
              className="min-h-[48px] w-full font-medium"
            >
              {busy ? 'Enviando PDF...' : 'Enviar PDF'}
            </TextButton>
          </div>
        </form>
      </div>
    </div>
  );
}
