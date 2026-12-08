import { z } from 'zod';
import { translateDbError } from '../../domain/dbErrors';
import {
  LIBRARY_BUCKET_ID,
  LIBRARY_CATEGORIES,
  buildStoragePath,
  validatePdfFile,
} from '../../domain/libraryValidation';
import {
  firstZodError,
  libraryFileInputSchema,
  type LibraryFileInput,
} from '../../domain/validation';
import { supabase } from '../../lib/supabase';

const libraryFileRecordSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  category: z.enum(LIBRARY_CATEGORIES),
  subject_id: z.string().uuid().nullable(),
  exam_year: z.coerce.number().int().nullable(),
  storage_path: z.string(),
  file_size_bytes: z.coerce.number().int(),
  created_at: z.string(),
});

export type LibraryFileRecord = z.output<typeof libraryFileRecordSchema>;

const LIBRARY_FILE_COLUMNS =
  'id, title, category, subject_id, exam_year, storage_path, file_size_bytes, created_at';

const SIGNED_URL_EXPIRES_SECONDS = 60 * 60; // 60 minutos

function requireSupabase() {
  if (!supabase) {
    throw new Error(
      'Conexão com o Supabase não configurada. Confira o arquivo .env.',
    );
  }
  return supabase;
}

export async function fetchLibraryFiles(): Promise<LibraryFileRecord[]> {
  const client = requireSupabase();

  const { data, error } = await client
    .from('library_files')
    .select(LIBRARY_FILE_COLUMNS)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = z.array(libraryFileRecordSchema).safeParse(data ?? []);
  if (!parsed.success) {
    throw new Error('Os arquivos da biblioteca vieram em formato inesperado.');
  }

  return parsed.data;
}

/**
 * Upload atômico:
 * 1. Valida PDF (tipo + tamanho <= 50 MB) e metadados com Zod.
 * 2. Envia o PDF para o bucket privado 'omnistudy-pdfs'.
 * 3. Grava os metadados em library_files (sem enviar user_id).
 * 4. Se a gravação no banco falhar, apaga o arquivo órfão do Storage.
 */
export async function uploadLibraryPdf(params: {
  userId: string;
  file: File;
  metadata: LibraryFileInput;
}): Promise<LibraryFileRecord> {
  const pdfCheck = validatePdfFile({
    name: params.file.name,
    type: params.file.type,
    sizeBytes: params.file.size,
  });

  if (!pdfCheck.valid) {
    throw new Error(pdfCheck.error ?? 'Arquivo PDF inválido.');
  }

  const validated = libraryFileInputSchema.safeParse(params.metadata);
  if (!validated.success) {
    throw new Error(firstZodError(validated.error));
  }

  const client = requireSupabase();
  const storagePath = buildStoragePath(params.userId, params.file.name);

  const { error: uploadError } = await client.storage
    .from(LIBRARY_BUCKET_ID)
    .upload(storagePath, params.file, {
      contentType: 'application/pdf',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(
      translateDbError(uploadError) ||
        'Não foi possível enviar o PDF para o armazenamento.',
    );
  }

  // O cliente NUNCA envia user_id; o Postgres preenche via default auth.uid().
  const { data, error: insertError } = await client
    .from('library_files')
    .insert({
      title: validated.data.title,
      category: validated.data.category,
      subject_id: validated.data.subject_id,
      exam_year: validated.data.exam_year,
      storage_path: storagePath,
      file_size_bytes: params.file.size,
    })
    .select(LIBRARY_FILE_COLUMNS)
    .single();

  if (insertError) {
    // Limpa arquivo órfão do Storage caso a gravação no banco falhe
    await client.storage.from(LIBRARY_BUCKET_ID).remove([storagePath]);
    throw new Error(translateDbError(insertError));
  }

  const parsed = libraryFileRecordSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error('O PDF salvo veio em um formato inesperado.');
  }

  return parsed.data;
}

/**
 * Gera URL assinada temporária de 60 minutos para abrir/baixar PDF de bucket privado.
 */
export async function getSignedPdfUrl(storagePath: string): Promise<string> {
  const client = requireSupabase();

  const { data, error } = await client.storage
    .from(LIBRARY_BUCKET_ID)
    .createSignedUrl(storagePath, SIGNED_URL_EXPIRES_SECONDS);

  if (error || !data?.signedUrl) {
    throw new Error(
      error
        ? translateDbError(error)
        : 'Não foi possível gerar o link seguro para abrir este PDF.',
    );
  }

  return data.signedUrl;
}

export async function deleteLibraryPdf(
  file: Pick<LibraryFileRecord, 'id' | 'storage_path'>,
): Promise<void> {
  const client = requireSupabase();

  const { error: storageError } = await client.storage
    .from(LIBRARY_BUCKET_ID)
    .remove([file.storage_path]);

  if (storageError) {
    throw new Error(translateDbError(storageError));
  }

  const { error: dbError } = await client
    .from('library_files')
    .delete()
    .eq('id', file.id);

  if (dbError) {
    throw new Error(translateDbError(dbError));
  }
}
