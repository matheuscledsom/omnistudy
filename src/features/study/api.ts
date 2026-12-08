import { z } from 'zod';
import { translateDbError } from '../../domain/dbErrors';
import {
  PLAN_ITEM_KINDS,
  PLAN_ITEM_STATUSES,
} from '../../domain/planReorder';
import {
  firstZodError,
  studyLogInputSchema,
  type StudyLogInput,
} from '../../domain/validation';
import { supabase } from '../../lib/supabase';
import type { PlanItemRecord } from '../planning/api';

const studyLogRecordSchema = z.object({
  id: z.string().uuid(),
  studied_date: z.string(),
  subject_id: z.string().uuid(),
  topic_id: z.string().uuid().nullable(),
  plan_item_id: z.string().uuid().nullable(),
  duration_minutes: z.coerce.number().int(),
  questions_total: z.coerce.number().int(),
  questions_correct: z.coerce.number().int(),
  notes: z.string().nullable(),
  created_at: z.string(),
});

const todayPlanItemSchema = z.object({
  id: z.string().uuid(),
  week_start: z.string(),
  planned_date: z.string(),
  subject_id: z.string().uuid().nullable(),
  topic_id: z.string().uuid().nullable(),
  planned_minutes: z.coerce.number().int(),
  status: z.enum(PLAN_ITEM_STATUSES),
  kind: z.enum(PLAN_ITEM_KINDS),
  position: z.coerce.number().int(),
  created_at: z.string(),
});

export type StudyLogRecord = z.output<typeof studyLogRecordSchema>;

export interface CreateStudyLogResult {
  log: StudyLogRecord;
  planItemCompletionWarning: string | null;
}

const STUDY_LOG_COLUMNS =
  'id, studied_date, subject_id, topic_id, plan_item_id, duration_minutes, questions_total, questions_correct, notes, created_at';

const PLAN_ITEM_COLUMNS =
  'id, week_start, planned_date, subject_id, topic_id, planned_minutes, status, kind, position, created_at';

function requireSupabase() {
  if (!supabase) {
    throw new Error(
      'Conexão com o Supabase não configurada. Confira o arquivo .env.',
    );
  }
  return supabase;
}

export async function fetchStudyLogs(): Promise<StudyLogRecord[]> {
  const client = requireSupabase();

  const { data, error } = await client
    .from('study_logs')
    .select(STUDY_LOG_COLUMNS)
    .order('studied_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = z.array(studyLogRecordSchema).safeParse(data ?? []);
  if (!parsed.success) {
    throw new Error('Os registros de estudo vieram em um formato inesperado.');
  }

  return parsed.data;
}

export async function fetchTodayPendingPlanItems(
  todayIso: string,
): Promise<PlanItemRecord[]> {
  const client = requireSupabase();

  const { data, error } = await client
    .from('plan_items')
    .select(PLAN_ITEM_COLUMNS)
    .eq('planned_date', todayIso)
    .neq('status', 'concluido')
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = z.array(todayPlanItemSchema).safeParse(data ?? []);
  if (!parsed.success) {
    throw new Error('Os blocos de hoje vieram em um formato inesperado.');
  }

  return parsed.data;
}

export async function createStudyLog(
  rawInput: Omit<
    StudyLogInput,
    'topic_id' | 'plan_item_id' | 'questions_total' | 'questions_correct' | 'notes'
  > & {
    topic_id?: string | null;
    plan_item_id?: string | null;
    questions_total?: number;
    questions_correct?: number;
    notes?: string | null;
  },
  options?: { completePlanItem?: boolean },
): Promise<CreateStudyLogResult> {
  const validated = studyLogInputSchema.safeParse(rawInput);
  if (!validated.success) {
    throw new Error(firstZodError(validated.error));
  }

  const client = requireSupabase();
  // O cliente NUNCA envia user_id; o Postgres preenche via default auth.uid().
  const { data, error } = await client
    .from('study_logs')
    .insert({
      studied_date: validated.data.studied_date,
      subject_id: validated.data.subject_id,
      topic_id: validated.data.topic_id,
      plan_item_id: validated.data.plan_item_id,
      duration_minutes: validated.data.duration_minutes,
      questions_total: validated.data.questions_total,
      questions_correct: validated.data.questions_correct,
      notes: validated.data.notes,
    })
    .select(STUDY_LOG_COLUMNS)
    .single();

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = studyLogRecordSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error('A sessão salva veio em um formato inesperado.');
  }

  let planItemCompletionWarning: string | null = null;
  if (options?.completePlanItem && validated.data.plan_item_id) {
    const { error: updateError } = await client
      .from('plan_items')
      .update({ status: 'concluido' })
      .eq('id', validated.data.plan_item_id);

    if (updateError) {
      planItemCompletionWarning =
        'A sessão foi salva, mas não foi possível marcar o bloco do planejamento como concluído automaticamente.';
    }
  }

  return {
    log: parsed.data,
    planItemCompletionWarning,
  };
}

export async function deleteStudyLog(logId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('study_logs').delete().eq('id', logId);

  if (error) {
    throw new Error(translateDbError(error));
  }
}
