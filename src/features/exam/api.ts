import { z } from 'zod';
import { translateDbError } from '../../domain/dbErrors';
import {
  areaWeightsSchema,
  examInputSchema,
  firstZodError,
  normalizeAreaWeights,
  type ExamInput,
} from '../../domain/validation';
import { supabase } from '../../lib/supabase';

const examRecordSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  exam_date: z.string().nullable(),
  daily_hours: z.coerce.number().nullable(),
  target_course: z.string().nullable(),
  area_weights: areaWeightsSchema
    .nullable()
    .optional()
    .transform((value) => normalizeAreaWeights(value)),
  created_at: z.string(),
});

export type ExamRecord = z.output<typeof examRecordSchema>;

const EXAM_COLUMNS =
  'id, name, exam_date, daily_hours, target_course, area_weights, created_at';

function requireSupabase() {
  if (!supabase) {
    throw new Error(
      'Conexão com o Supabase não configurada. Confira o arquivo .env.',
    );
  }
  return supabase;
}

export async function fetchMyExam(): Promise<ExamRecord | null> {
  const client = requireSupabase();

  const { data, error } = await client
    .from('exams')
    .select(EXAM_COLUMNS)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(translateDbError(error));
  }

  if (!data) {
    return null;
  }

  const parsed = examRecordSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error('Os dados da prova vieram em um formato inesperado.');
  }

  return parsed.data;
}

export async function saveMyExam(
  rawInput: ExamInput,
  existingExamId?: string,
): Promise<ExamRecord> {
  const validated = examInputSchema.safeParse(rawInput);
  if (!validated.success) {
    throw new Error(firstZodError(validated.error));
  }

  const client = requireSupabase();
  // O cliente NUNCA envia user_id; o Postgres preenche via default auth.uid() e RLS.
  const payload = {
    name: validated.data.name,
    exam_date: validated.data.exam_date,
    daily_hours: validated.data.daily_hours,
    target_course: validated.data.target_course,
    area_weights: validated.data.area_weights,
  };

  if (existingExamId) {
    const { data, error } = await client
      .from('exams')
      .update(payload)
      .eq('id', existingExamId)
      .select(EXAM_COLUMNS)
      .single();

    if (error) {
      throw new Error(translateDbError(error));
    }

    const parsed = examRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new Error('Os dados salvos da prova vieram em formato inesperado.');
    }
    return parsed.data;
  }

  const { data, error } = await client
    .from('exams')
    .insert(payload)
    .select(EXAM_COLUMNS)
    .single();

  if (error) {
    // Se já existia uma prova para este usuário (ex.: duplo clique ou outra aba), atualiza.
    if (error.code === '23505') {
      const existing = await fetchMyExam();
      if (existing) {
        return saveMyExam(validated.data, existing.id);
      }
    }
    throw new Error(translateDbError(error));
  }

  const parsed = examRecordSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error('Os dados salvos da prova vieram em formato inesperado.');
  }

  return parsed.data;
}
