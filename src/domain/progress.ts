export const TOPIC_STATUSES = [
  'nao_iniciado',
  'estudado',
  'revisado',
  'dominado',
] as const;

export type TopicStatus = (typeof TOPIC_STATUSES)[number];

export const TOPIC_STATUS_LABELS: Record<TopicStatus, string> = {
  nao_iniciado: 'Não iniciado',
  estudado: 'Estudado',
  revisado: 'Revisado',
  dominado: 'Dominado',
};

export interface TopicWithStatus {
  status: TopicStatus;
}

export interface ProgressByStatusResult {
  total: number;
  estudadoCount: number;
  revisadoCount: number;
  dominadoCount: number;
  estudado: number;
  revisado: number;
  dominado: number;
}

export interface SubjectProgressResult {
  done: number;
  total: number;
}

/**
 * Calcula percentuais acumulados por estágio:
 * - estudado = estudado + revisado + dominado
 * - revisado = revisado + dominado
 * - dominado = dominado
 * Sem tópicos, devolve null (nunca 0%).
 */
export function progressByStatus(
  topics: readonly TopicWithStatus[],
): ProgressByStatusResult | null {
  const total = topics.length;
  if (total === 0) {
    return null;
  }

  let estudadoCount = 0;
  let revisadoCount = 0;
  let dominadoCount = 0;

  for (const topic of topics) {
    if (topic.status === 'dominado') {
      dominadoCount += 1;
      revisadoCount += 1;
      estudadoCount += 1;
    } else if (topic.status === 'revisado') {
      revisadoCount += 1;
      estudadoCount += 1;
    } else if (topic.status === 'estudado') {
      estudadoCount += 1;
    }
  }

  return {
    total,
    estudadoCount,
    revisadoCount,
    dominadoCount,
    estudado: Math.round((estudadoCount / total) * 100),
    revisado: Math.round((revisadoCount / total) * 100),
    dominado: Math.round((dominadoCount / total) * 100),
  };
}

/**
 * Conta quantos tópicos da disciplina já saíram de "não iniciado".
 */
export function subjectProgress(
  topics: readonly TopicWithStatus[],
): SubjectProgressResult {
  let done = 0;
  for (const topic of topics) {
    if (topic.status !== 'nao_iniciado') {
      done += 1;
    }
  }

  return { done, total: topics.length };
}
