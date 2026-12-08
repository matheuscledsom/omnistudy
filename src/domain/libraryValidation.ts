import { normalizeTopicKey } from './topicList';

export const LIBRARY_BUCKET_ID = 'omnistudy-pdfs';
export const MAX_PDF_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export const LIBRARY_CATEGORIES = [
  'prova',
  'gabarito',
  'edital',
  'apostila',
  'resumo',
  'outro',
] as const;

export type LibraryCategory = (typeof LIBRARY_CATEGORIES)[number];

export const LIBRARY_CATEGORY_LABELS: Record<LibraryCategory, string> = {
  prova: 'Prova',
  gabarito: 'Gabarito',
  edital: 'Edital',
  apostila: 'Apostila',
  resumo: 'Resumo',
  outro: 'Outro',
};

export const LIBRARY_CATEGORY_FILTER_LABELS: Record<
  LibraryCategory | 'all',
  string
> = {
  all: 'Todas',
  prova: 'Provas',
  gabarito: 'Gabaritos',
  edital: 'Editais',
  apostila: 'Apostilas',
  resumo: 'Resumos',
  outro: 'Outros',
};

export interface PdfFileCandidate {
  name: string;
  type: string;
  sizeBytes: number;
}

export interface PdfValidationResult {
  valid: boolean;
  error: string | null;
}

export interface LibraryFilterableFile {
  title: string;
  category: LibraryCategory;
  subject_id: string | null;
}

export interface LibraryFilterOptions {
  query: string;
  category: LibraryCategory | 'all';
  subjectId: string | 'all';
}

/**
 * Valida se o arquivo selecionado é um PDF válido e respeita o limite de 50 MB.
 */
export function validatePdfFile(
  file: PdfFileCandidate,
  maxBytes: number = MAX_PDF_SIZE_BYTES,
): PdfValidationResult {
  const cleanName = file.name.trim();
  const cleanType = file.type.trim().toLowerCase();
  const hasPdfExtension = /\.pdf$/i.test(cleanName);
  const hasPdfMime =
    cleanType === 'application/pdf' || cleanType === 'application/x-pdf';

  // Alguns navegadores enviam type vazio para arquivos locais; aceitamos se terminar em .pdf.
  const isPdf = hasPdfMime || (cleanType === '' && hasPdfExtension);
  if (!isPdf || !hasPdfExtension) {
    return {
      valid: false,
      error: 'Escolha um arquivo no formato PDF (.pdf).',
    };
  }

  if (!Number.isFinite(file.sizeBytes) || file.sizeBytes <= 0) {
    return {
      valid: false,
      error: 'O arquivo selecionado está vazio ou não pôde ser lido.',
    };
  }

  if (file.sizeBytes > maxBytes) {
    return {
      valid: false,
      error: 'O PDF passa do limite de 50 MB.',
    };
  }

  return { valid: true, error: null };
}

/**
 * Extrai o título sugerido a partir do nome do arquivo (remove ".pdf").
 */
export function suggestTitleFromFileName(fileName: string): string {
  return fileName
    .trim()
    .replace(/\.pdf$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Sanitiza acentos e espaços e gera caminho seguro:
 * `${userId}/${timestamp}-${slug}.pdf`
 */
export function buildStoragePath(
  userId: string,
  originalFileName: string,
  timestamp: number = Date.now(),
): string {
  const cleanUserId = userId.trim();
  if (!cleanUserId) {
    throw new Error('Usuário não identificado para salvar o arquivo.');
  }

  const baseName = originalFileName.trim().replace(/\.pdf$/i, '');
  const slug = baseName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

  const safeSlug = slug || 'documento';
  const safeTimestamp = Math.trunc(Math.abs(timestamp));
  return `${cleanUserId}/${safeTimestamp}-${safeSlug}.pdf`;
}

/**
 * Formata o tamanho do arquivo em KB ou MB para exibição.
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 KB';
  }

  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${Math.max(1, Math.round(kb))} KB`;
  }

  const mb = kb / 1024;
  return `${mb.toFixed(1).replace('.', ',')} MB`;
}

/**
 * Filtra arquivos da biblioteca por título, categoria e disciplina
 * sem diferenciar maiúsculas ou acentos.
 */
export function filterLibraryFiles<T extends LibraryFilterableFile>(
  files: readonly T[],
  options: LibraryFilterOptions,
): T[] {
  const normalizedQuery = normalizeTopicKey(options.query);

  return files.filter((file) => {
    if (options.category !== 'all' && file.category !== options.category) {
      return false;
    }

    if (options.subjectId !== 'all' && file.subject_id !== options.subjectId) {
      return false;
    }

    if (normalizedQuery) {
      const normalizedTitle = normalizeTopicKey(file.title);
      if (!normalizedTitle.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });
}
