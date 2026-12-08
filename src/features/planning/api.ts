import { z } from 'zod';
import { translateDbError } from '../../domain/dbErrors';
import {
  PLAN_ITEM_KINDS,
  PLAN_ITEM_STATUSES,
  mapPlannerBlockKindToPlanItemKind,
  type PlanItemPatch,
} from '../../domain/planReorder';
import type { PlannedDay } from '../../domain/planner';
import {
  firstZodError,
  planItemDetailsUpdateSchema,
  planItemInputSchema,
  planItemStatusSchema,
  type PlanItemDetailsUpdate,
  type PlanItemInput,
} from '../../domain/validation';
import { supabase } from '../../lib/supabase';

const planItemRecordSchema = z.object({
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

export type PlanItemRecord = z.output<typeof planItemRecordSchema>;

const PLAN_ITEM_COLUMNS =
  'id, week_start, planned_date, subject_id, topic_id, planned_minutes, status, kind, position, created_at';

const planItemPatchSchema = z.object({
  id: z.string().uuid(),
  planned_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: planItemStatusSchema,
  position: z.number().int().min(0),
});

function requireSupabase() {
  if (!supabase) {
    throw new Error(
      'Conexão com o Supabase não configurada. Confira o arquivo .env.',
    );
  }
  return supabase;
}

export async function fetchWeekPlanItems(
  weekStart: string,
): Promise<PlanItemRecord[]> {
  const client = requireSupabase();

  const { data, error } = await client
    .from('plan_items')
    .select(PLAN_ITEM_COLUMNS)
    .eq('week_start', weekStart)
    .order('planned_date', { ascending: true })
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = z.array(planItemRecordSchema).safeParse(data ?? []);
  if (!parsed.success) {
    throw new Error(
      'Os blocos do planejamento vieram em um formato inesperado.',
    );
  }

  return parsed.data;
}

/**
 * Grava os blocos produzidos por generateWeeklyPlan na semana escolhida.
 * Insere os novos blocos primeiro e só apaga os antigos se a gravação der certo,
 * evitando perder a semana atual em caso de falha de conexão.
 */
export async function applyGeneratedWeekPlan(
  weekStart: string,
  days: readonly PlannedDay[],
  existingItemIds: readonly string[],
): Promise<PlanItemRecord[]> {
  const rows: Array<{
    week_start: string;
    planned_date: string;
    subject_id: string | null;
    topic_id: string | null;
    planned_minutes: number;
    status: 'pendente';
    kind: PlanItemInput['kind'];
    position: number;
  }> = [];

  for (const day of days) {
    day.blocks.forEach((block, index) => {
      const validated = planItemInputSchema.safeParse({
        week_start: weekStart,
        planned_date: day.date,
        subject_id: block.subjectId,
        topic_id: block.topicId,
        planned_minutes: block.minutes,
        status: 'pendente',
        kind: mapPlannerBlockKindToPlanItemKind(block.kind),
        position: index,
      });

      if (!validated.success) {
        throw new Error(firstZodError(validated.error));
      }

      // O cliente NUNCA envia user_id; o Postgres preenche via default auth.uid().
      rows.push({
        week_start: validated.data.week_start,
        planned_date: validated.data.planned_date,
        subject_id: validated.data.subject_id,
        topic_id: validated.data.topic_id,
        planned_minutes: validated.data.planned_minutes,
        status: 'pendente',
        kind: validated.data.kind,
        position: validated.data.position,
      });
    });
  }

  if (rows.length === 0) {
    throw new Error(
      'Não foi possível gerar blocos para esta semana. Confira suas disciplinas e horas diárias.',
    );
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('plan_items')
    .insert(rows)
    .select(PLAN_ITEM_COLUMNS);

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = z.array(planItemRecordSchema).safeParse(data ?? []);
  if (!parsed.success) {
    throw new Error('Os blocos salvos vieram em um formato inesperado.');
  }

  if (existingItemIds.length > 0) {
    const { error: deleteError } = await client
      .from('plan_items')
      .delete()
      .in('id', [...existingItemIds]);

    if (deleteError) {
      throw new Error(translateDbError(deleteError));
    }
  }

  return parsed.data;
}

export async function createPlanItem(
  rawInput: Omit<PlanItemInput, 'status' | 'position'> & {
    status?: PlanItemInput['status'];
    position?: number;
  },
): Promise<PlanItemRecord> {
  const validated = planItemInputSchema.safeParse(rawInput);
  if (!validated.success) {
    throw new Error(firstZodError(validated.error));
  }

  const client = requireSupabase();
  // O cliente NUNCA envia user_id; o Postgres preenche via default auth.uid().
  const { data, error } = await client
    .from('plan_items')
    .insert({
      week_start: validated.data.week_start,
      planned_date: validated.data.planned_date,
      subject_id: validated.data.subject_id,
      topic_id: validated.data.topic_id,
      planned_minutes: validated.data.planned_minutes,
      status: validated.data.status,
      kind: validated.data.kind,
      position: validated.data.position,
    })
    .select(PLAN_ITEM_COLUMNS)
    .single();

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = planItemRecordSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error('O bloco salvo veio em um formato inesperado.');
  }

  return parsed.data;
}

export async function updatePlanItemDetails(
  itemId: string,
  rawDetails: PlanItemDetailsUpdate,
): Promise<PlanItemRecord> {
  const validated = planItemDetailsUpdateSchema.safeParse(rawDetails);
  if (!validated.success) {
    throw new Error(firstZodError(validated.error));
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('plan_items')
    .update({
      planned_date: validated.data.planned_date,
      subject_id: validated.data.subject_id,
      topic_id: validated.data.topic_id,
      planned_minutes: validated.data.planned_minutes,
      kind: validated.data.kind,
    })
    .eq('id', itemId)
    .select(PLAN_ITEM_COLUMNS)
    .single();

  if (error) {
    throw new Error(translateDbError(error));
  }

  const parsed = planItemRecordSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error('O bloco atualizado veio em um formato inesperado.');
  }

  return parsed.data;
}

export async function applyPlanItemPatches(
  patches: readonly PlanItemPatch[],
): Promise<void> {
  if (patches.length === 0) {
    return;
  }

  const validatedPatches = patches.map((patch) => {
    const parsed = planItemPatchSchema.safeParse(patch);
    if (!parsed.success) {
      throw new Error(firstZodError(parsed.error));
    }
    return parsed.data;
  });

  const client = requireSupabase();
  const results = await Promise.all(
    validatedPatches.map((patch) =>
      client
        .from('plan_items')
        .update({
          planned_date: patch.planned_date,
          status: patch.status,
          position: patch.position,
        })
        .eq('id', patch.id),
    ),
  );

  const failed = results.find((result) => result.error !== null);
  if (failed?.error) {
    throw new Error(translateDbError(failed.error));
  }
}

export async function deletePlanItem(itemId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('plan_items').delete().eq('id', itemId);

  if (error) {
    throw new Error(translateDbError(error));
  }
}
