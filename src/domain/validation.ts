import { z } from 'zod';
import { ENEM_AREA_KEYS, type EnemAreaKey } from './enemStructure';
import { PLAN_ITEM_KINDS, PLAN_ITEM_STATUSES } from './planReorder';
import { TOPIC_STATUSES } from './progress';
import { MAX_TOPIC_TITLE_LENGTH } from './topicList';

export type AreaWeights = Partial<Record<EnemAreaKey, number>>;

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

function isValidIsoCalendarDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const optionalWeightValueSchema = z
  .number({ error: 'Informe um peso numérico válido.' })
  .finite('Informe um peso numérico válido.')
  .min(0, 'O peso precisa ser maior ou igual a zero.')
  .optional()
  .nullable();

export const areaWeightsSchema = z
  .object({
    linguagens: optionalWeightValueSchema,
    humanas: optionalWeightValueSchema,
    natureza: optionalWeightValueSchema,
    matematica: optionalWeightValueSchema,
    redacao: optionalWeightValueSchema,
  })
  .strict();

export function normalizeAreaWeights(
  weights: Partial<Record<EnemAreaKey, number | null | undefined>> | null | undefined,
): AreaWeights | null {
  if (!weights) {
    return null;
  }

  const cleaned: AreaWeights = {};
  let hasAny = false;

  for (const area of ENEM_AREA_KEYS) {
    const value = weights[area];
    if (typeof value === 'number' && Number.isFinite(value)) {
      cleaned[area] = value;
      hasAny = true;
    }
  }

  return hasAny ? cleaned : null;
}

export const examInputSchema = z.object({
  name: z
    .string({ error: 'Digite o nome da sua meta.' })
    .trim()
    .min(1, 'Digite o nome da sua meta.')
    .max(120, 'O nome da meta pode ter no máximo 120 caracteres.'),
  exam_date: z
    .union([
      z.null(),
      z
        .string()
        .trim()
        .refine(
          (value) => value === '' || isValidIsoCalendarDate(value),
          'Escolha uma data válida para a prova.',
        ),
    ])
    .transform((value) => (value && value.length > 0 ? value : null)),
  daily_hours: z
    .number({ error: 'Informe quantas horas por dia você pretende estudar.' })
    .finite('Informe um número válido de horas por dia.')
    .min(0.5, 'Informe pelo menos 0,5 hora por dia.')
    .max(16, 'O máximo permitido é 16 horas por dia.'),
  target_course: z
    .string()
    .trim()
    .max(120, 'O curso pode ter no máximo 120 caracteres.')
    .nullable()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  area_weights: areaWeightsSchema
    .nullable()
    .optional()
    .transform((value) => normalizeAreaWeights(value)),
});

export type ExamInput = z.output<typeof examInputSchema>;

export const subjectInputSchema = z.object({
  name: z
    .string({ error: 'Digite o nome da disciplina.' })
    .trim()
    .min(1, 'Digite o nome da disciplina.')
    .max(80, 'O nome da disciplina pode ter no máximo 80 caracteres.'),
  area: z.enum(ENEM_AREA_KEYS, {
    error: 'Escolha uma das 5 áreas do ENEM.',
  }),
  color: z
    .string()
    .trim()
    .regex(HEX_COLOR_PATTERN, 'Cor de tag inválida.'),
  weight: z
    .number({ error: 'Informe um peso numérico válido.' })
    .finite('Informe um peso numérico válido.')
    .positive('O peso da disciplina precisa ser maior que zero.')
    .nullable()
    .optional()
    .transform((value) => (typeof value === 'number' ? value : null)),
  position: z
    .number()
    .int()
    .min(0)
    .optional()
    .default(0),
});

export type SubjectInput = z.output<typeof subjectInputSchema>;

export const topicTitleSchema = z
  .string({ error: 'Digite o nome do tópico.' })
  .trim()
  .min(1, 'Digite o nome do tópico.')
  .max(
    MAX_TOPIC_TITLE_LENGTH,
    `O tópico pode ter no máximo ${MAX_TOPIC_TITLE_LENGTH} caracteres.`,
  );

export const topicStatusSchema = z.enum(TOPIC_STATUSES, {
  error: 'Estado do tópico inválido.',
});

export const planItemStatusSchema = z.enum(PLAN_ITEM_STATUSES, {
  error: 'Estado do bloco inválido.',
});

export const planItemKindSchema = z.enum(PLAN_ITEM_KINDS, {
  error: 'Tipo do bloco inválido.',
});

export const planItemInputSchema = z
  .object({
    week_start: z
      .string()
      .trim()
      .refine(isValidIsoCalendarDate, 'Data inicial da semana inválida.'),
    planned_date: z
      .string()
      .trim()
      .refine(isValidIsoCalendarDate, 'Data do bloco inválida.'),
    subject_id: z
      .string()
      .uuid('Disciplina inválida.')
      .nullable()
      .optional()
      .transform((value) => value ?? null),
    topic_id: z
      .string()
      .uuid('Tópico inválido.')
      .nullable()
      .optional()
      .transform((value) => value ?? null),
    planned_minutes: z
      .number({ error: 'Informe a duração em minutos.' })
      .int('A duração precisa ser um número inteiro de minutos.')
      .min(1, 'A duração precisa ser maior que zero.')
      .max(960, 'A duração máxima por bloco é de 960 minutos (16 horas).'),
    status: planItemStatusSchema.optional().default('pendente'),
    kind: planItemKindSchema.optional().default('estudo'),
    position: z.number().int().min(0).optional().default(0),
  })
  .refine(
    (data) =>
      data.subject_id !== null ||
      data.kind === 'simulado' ||
      data.kind === 'revisao',
    {
      message: 'Escolha uma disciplina para este bloco.',
      path: ['subject_id'],
    },
  );

export type PlanItemInput = z.output<typeof planItemInputSchema>;

export const planItemDetailsUpdateSchema = z
  .object({
    planned_date: z
      .string()
      .trim()
      .refine(isValidIsoCalendarDate, 'Data do bloco inválida.'),
    subject_id: z
      .string()
      .uuid('Disciplina inválida.')
      .nullable()
      .optional()
      .transform((value) => value ?? null),
    topic_id: z
      .string()
      .uuid('Tópico inválido.')
      .nullable()
      .optional()
      .transform((value) => value ?? null),
    planned_minutes: z
      .number({ error: 'Informe a duração em minutos.' })
      .int('A duração precisa ser um número inteiro de minutos.')
      .min(1, 'A duração precisa ser maior que zero.')
      .max(960, 'A duração máxima por bloco é de 960 minutos (16 horas).'),
    kind: planItemKindSchema,
  })
  .refine(
    (data) =>
      data.subject_id !== null ||
      data.kind === 'simulado' ||
      data.kind === 'revisao',
    {
      message: 'Escolha uma disciplina para este bloco.',
      path: ['subject_id'],
    },
  );

export type PlanItemDetailsUpdate = z.output<typeof planItemDetailsUpdateSchema>;

/**
 * Converte texto digitado em português ("2,5" ou "2.5") para número.
 * Retorna null quando o campo está vazio e NaN quando o texto é inválido.
 */
export function parsePtBrNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  const normalized = trimmed.replace(',', '.');
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) {
    return Number.NaN;
  }

  return Number(normalized);
}

export function firstZodError(error: z.ZodError): string {
  return (
    error.issues[0]?.message ?? 'Confira os dados preenchidos e tente novamente.'
  );
}
