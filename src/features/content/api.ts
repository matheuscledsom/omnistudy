import { z } from 'zod';
import { translateDbError } from '../../domain/dbErrors';
import { ENEM_AREA_KEYS } from '../../domain/enemStructure';
import { TOPIC_STATUSES, type TopicStatus } from '../../domain/progress';
import {
  firstZodError,
  subjectInputSchema,
  topicStatusSchema,
  topicTitleSchema,
  type SubjectInput,
} from '../../domain/validation';
import { supabase } from '../../lib/supabase';

const subjectRecordSchema = z.object({
  id: z.string().uuid(),
  exam_id: z.string().uuid(),
  name: z.string(),
  area: z.enum(ENEM_AREA_KEYS),
  color: z.string(),
  weight: z.coerce.number().nullable(),
  position: z.coerce.number().int(),
  created_at: z.string(),
});

const topicRecordSchema = z.object({
  id: z.string().uuid(),
  subject_id: z.string().uuid(),
  title: z.string(),
  position: z.coerce.number().int(),
  status: z.enum(TOPIC_STATUSES),
  status_changed_at: z.string(),
  created_at: z.string(),
});

export type SubjectRecord = z.output<typeof subjectRecordSchema>;
export type TopicRecord = z.output<typeof topicRecordSchema>;

const SUBJECT_COLUMNS =
  'id, exam_id, name, area, color, weight, position, created_at';
const TOPIC_COLUMNS =
  'id, subject_id, title, position, status, status_changed_at, created_at';

function requireSupabase() {
  if (!supabase) {
    throw new Error(
      'Conexão com o Supabase não configurada. Confira o arquivo .env.',
    );
  }
  return supabase;
}

export async function fetchSubjects(examId: string): Promise<SubjectRecord[]> {
  const client = requireSupabase();

  const { data, error } = await client
    .from('subjects')
    .select(SUBJECT_COLUMNS)
    .eq('exam_id', examId)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = z.array(subjectRecordSchema).safeParse(data ?? []);
  if (!parsed.success) {
    throw new Error('As disciplinas vieram em um formato inesperado.');
  }

  return parsed.data;
}

export async function createSubject(
  examId: string,
  rawInput: Omit<SubjectInput, 'weight' | 'position'> & {
    weight?: number | null;
    position?: number;
  },
): Promise<SubjectRecord> {
  const validated = subjectInputSchema.safeParse(rawInput);
  if (!validated.success) {
    throw new Error(firstZodError(validated.error));
  }

  const client = requireSupabase();
  // O cliente NUNCA envia user_id; o banco preenche via default auth.uid().
  const { data, error } = await client
    .from('subjects')
    .insert({
      exam_id: examId,
      name: validated.data.name,
      area: validated.data.area,
      color: validated.data.color,
      weight: validated.data.weight,
      position: validated.data.position,
    })
    .select(SUBJECT_COLUMNS)
    .single();

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = subjectRecordSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error('A disciplina salva veio em um formato inesperado.');
  }

  return parsed.data;
}

export async function createSubjectsBatch(
  examId: string,
  rawInputs: Array<
    Omit<SubjectInput, 'weight' | 'position'> & {
      weight?: number | null;
      position?: number;
    }
  >,
): Promise<SubjectRecord[]> {
  if (rawInputs.length === 0) {
    throw new Error('Selecione pelo menos uma disciplina para continuar.');
  }

  const rows = rawInputs.map((item, index) => {
    const validated = subjectInputSchema.safeParse({
      ...item,
      position: item.position ?? index,
    });
    if (!validated.success) {
      throw new Error(firstZodError(validated.error));
    }
    return {
      exam_id: examId,
      name: validated.data.name,
      area: validated.data.area,
      color: validated.data.color,
      weight: validated.data.weight,
      position: validated.data.position,
    };
  });

  const client = requireSupabase();
  const { data, error } = await client
    .from('subjects')
    .insert(rows)
    .select(SUBJECT_COLUMNS);

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = z.array(subjectRecordSchema).safeParse(data ?? []);
  if (!parsed.success) {
    throw new Error('As disciplinas salvas vieram em um formato inesperado.');
  }

  return parsed.data;
}

export async function deleteSubject(subjectId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('subjects').delete().eq('id', subjectId);

  if (error) {
    throw new Error(translateDbError(error));
  }
}

export async function fetchAllTopics(): Promise<TopicRecord[]> {
  const client = requireSupabase();

  const { data, error } = await client
    .from('topics')
    .select(TOPIC_COLUMNS)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = z.array(topicRecordSchema).safeParse(data ?? []);
  if (!parsed.success) {
    throw new Error('Os tópicos vieram em um formato inesperado.');
  }

  return parsed.data;
}

export async function createTopic(
  subjectId: string,
  rawTitle: string,
  position: number,
): Promise<TopicRecord> {
  const validated = topicTitleSchema.safeParse(rawTitle);
  if (!validated.success) {
    throw new Error(firstZodError(validated.error));
  }

  const client = requireSupabase();
  // O cliente NUNCA envia user_id; o banco preenche via default auth.uid().
  const { data, error } = await client
    .from('topics')
    .insert({
      subject_id: subjectId,
      title: validated.data,
      position,
    })
    .select(TOPIC_COLUMNS)
    .single();

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = topicRecordSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error('O tópico salvo veio em um formato inesperado.');
  }

  return parsed.data;
}

export async function importTopicsBatch(
  subjectId: string,
  rawTitles: readonly string[],
  startPosition: number,
): Promise<TopicRecord[]> {
  if (rawTitles.length === 0) {
    return [];
  }

  const rows = rawTitles.map((rawTitle, index) => {
    const validated = topicTitleSchema.safeParse(rawTitle);
    if (!validated.success) {
      throw new Error(firstZodError(validated.error));
    }

    return {
      subject_id: subjectId,
      title: validated.data,
      position: startPosition + index,
    };
  });

  const client = requireSupabase();
  const { data, error } = await client
    .from('topics')
    .insert(rows)
    .select(TOPIC_COLUMNS);

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = z.array(topicRecordSchema).safeParse(data ?? []);
  if (!parsed.success) {
    throw new Error('Os tópicos importados vieram em um formato inesperado.');
  }

  return parsed.data;
}

export async function updateTopicTitle(
  topicId: string,
  rawTitle: string,
): Promise<TopicRecord> {
  const validated = topicTitleSchema.safeParse(rawTitle);
  if (!validated.success) {
    throw new Error(firstZodError(validated.error));
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('topics')
    .update({ title: validated.data })
    .eq('id', topicId)
    .select(TOPIC_COLUMNS)
    .single();

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = topicRecordSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error('O tópico atualizado veio em um formato inesperado.');
  }

  return parsed.data;
}

export async function updateTopicStatus(
  topicId: string,
  rawStatus: TopicStatus,
): Promise<TopicRecord> {
  const validated = topicStatusSchema.safeParse(rawStatus);
  if (!validated.success) {
    throw new Error(firstZodError(validated.error));
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('topics')
    .update({ status: validated.data })
    .eq('id', topicId)
    .select(TOPIC_COLUMNS)
    .single();

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = topicRecordSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error('O tópico atualizado veio em um formato inesperado.');
  }

  return parsed.data;
}

export async function deleteTopic(topicId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('topics').delete().eq('id', topicId);

  if (error) {
    throw new Error(translateDbError(error));
  }
}
