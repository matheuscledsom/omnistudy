import { accuracyBand, type AccuracyBand } from './accuracy';
import { addDays, getMondayOfWeek } from './weekDates';

export type TrafficLight = 'sem_dados' | AccuracyBand;

export type StudyPeriod = 'week' | 'last_30_days' | 'all';

export const STUDY_PERIOD_LABELS: Record<StudyPeriod, string> = {
  week: 'Esta semana',
  last_30_days: 'Últimos 30 dias',
  all: 'Todo o período',
};

export interface TimerTimestampInput {
  startedAtMs: number | null;
  pausedTotalMs: number;
  pausedAtMs: number | null;
  nowMs: number;
}

export interface StudyLogMetricLike {
  studied_date?: string;
  subject_id: string;
  duration_minutes: number;
  questions_total: number;
  questions_correct: number;
}

export interface StudySubjectLike {
  id: string;
  name: string;
  color: string;
}

export interface StudyLogsSummary {
  sessionCount: number;
  totalMinutes: number;
  totalQuestions: number;
  totalCorrect: number;
  accuracyPercent: number | null;
}

export interface SubjectStudyMetrics {
  subjectId: string;
  subjectName: string;
  subjectColor: string;
  sessionCount: number;
  totalMinutes: number;
  totalQuestions: number;
  totalCorrect: number;
  accuracyPercent: number | null;
  trafficLight: TrafficLight;
}

/**
 * Calcula segundos decorridos a partir de timestamps reais (Date.now()),
 * evitando atrasos quando o navegador reduz timers em segundo plano.
 */
export function computeElapsedSeconds(input: TimerTimestampInput): number {
  const { startedAtMs, pausedTotalMs, pausedAtMs, nowMs } = input;
  if (startedAtMs === null || !Number.isFinite(startedAtMs)) {
    return 0;
  }

  const endMs =
    pausedAtMs !== null && Number.isFinite(pausedAtMs) ? pausedAtMs : nowMs;
  if (!Number.isFinite(endMs)) {
    return 0;
  }

  const safePausedTotal =
    Number.isFinite(pausedTotalMs) && pausedTotalMs > 0 ? pausedTotalMs : 0;
  const elapsedMs = Math.max(0, endMs - startedAtMs - safePausedTotal);
  return Math.floor(elapsedMs / 1000);
}

export function formatTimerDisplay(totalSeconds: number): string {
  const safe =
    Number.isFinite(totalSeconds) && totalSeconds > 0
      ? Math.floor(totalSeconds)
      : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

export function elapsedSecondsToMinutes(totalSeconds: number): number {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return 1;
  }
  return Math.min(960, Math.max(1, Math.round(totalSeconds / 60)));
}

/**
 * Resume tempo total, questões, acertos e percentual de acertos.
 * Sem questões (totalQuestions === 0), accuracyPercent é null (nunca 0%).
 */
export function summarizeStudyLogs(
  logs: readonly Pick<
    StudyLogMetricLike,
    'duration_minutes' | 'questions_total' | 'questions_correct'
  >[],
): StudyLogsSummary {
  let totalMinutes = 0;
  let totalQuestions = 0;
  let totalCorrect = 0;

  for (const log of logs) {
    totalMinutes += Math.max(0, log.duration_minutes);
    totalQuestions += Math.max(0, log.questions_total);
    totalCorrect += Math.max(0, log.questions_correct);
  }

  const accuracyPercent =
    totalQuestions === 0
      ? null
      : Math.round((totalCorrect / totalQuestions) * 1000) / 10;

  return {
    sessionCount: logs.length,
    totalMinutes,
    totalQuestions,
    totalCorrect,
    accuracyPercent,
  };
}

/**
 * Classifica o percentual de acertos no semáforo:
 * - null -> 'sem_dados'
 * - abaixo de 70 -> 'vermelho'
 * - de 70 a 80 (inclusive) -> 'amarelo'
 * - acima de 80 -> 'verde'
 */
export function trafficLightForAccuracy(
  accuracyPercent: number | null,
): TrafficLight {
  if (accuracyPercent === null || !Number.isFinite(accuracyPercent)) {
    return 'sem_dados';
  }
  return accuracyBand(accuracyPercent);
}

/**
 * Agrupa métricas por disciplina apenas para disciplinas com registro real.
 * Nunca inventa entradas para disciplinas sem sessões.
 */
export function groupLogsBySubject(
  logs: readonly StudyLogMetricLike[],
  subjects: readonly StudySubjectLike[],
): SubjectStudyMetrics[] {
  if (logs.length === 0) {
    return [];
  }

  const subjectMap = new Map<string, StudySubjectLike>();
  for (const subject of subjects) {
    subjectMap.set(subject.id, subject);
  }

  const grouped = new Map<string, StudyLogMetricLike[]>();
  for (const log of logs) {
    const list = grouped.get(log.subject_id);
    if (list) {
      list.push(log);
    } else {
      grouped.set(log.subject_id, [log]);
    }
  }

  const result: SubjectStudyMetrics[] = [];
  for (const [subjectId, subjectLogs] of grouped.entries()) {
    const summary = summarizeStudyLogs(subjectLogs);
    const subject = subjectMap.get(subjectId);

    result.push({
      subjectId,
      subjectName: subject?.name ?? 'Disciplina removida',
      subjectColor: subject?.color ?? '#8E8E93',
      sessionCount: summary.sessionCount,
      totalMinutes: summary.totalMinutes,
      totalQuestions: summary.totalQuestions,
      totalCorrect: summary.totalCorrect,
      accuracyPercent: summary.accuracyPercent,
      trafficLight: trafficLightForAccuracy(summary.accuracyPercent),
    });
  }

  return result.sort((a, b) => {
    if (b.totalMinutes !== a.totalMinutes) {
      return b.totalMinutes - a.totalMinutes;
    }
    return a.subjectName.localeCompare(b.subjectName, 'pt-BR');
  });
}

export function getStudyPeriodStartDate(
  period: StudyPeriod,
  todayIso: string,
): string | null {
  if (period === 'all') {
    return null;
  }
  if (period === 'week') {
    return getMondayOfWeek(todayIso);
  }
  return addDays(todayIso, -29);
}

export function filterLogsByPeriod<T extends { studied_date: string }>(
  logs: readonly T[],
  period: StudyPeriod,
  todayIso: string,
): T[] {
  const startDate = getStudyPeriodStartDate(period, todayIso);
  if (!startDate) {
    return [...logs];
  }
  return logs.filter((log) => log.studied_date >= startDate);
}

export function formatDurationHoursMinutes(totalMinutes: number): string {
  const safe =
    Number.isFinite(totalMinutes) && totalMinutes > 0
      ? Math.round(totalMinutes)
      : 0;
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;

  if (hours === 0) {
    return `${minutes}min`;
  }
  return `${hours}h ${minutes}min`;
}

export function formatAccuracyPercent(accuracyPercent: number | null): string {
  if (accuracyPercent === null || !Number.isFinite(accuracyPercent)) {
    return 'Ainda sem dados';
  }
  const formatted = Number.isInteger(accuracyPercent)
    ? String(accuracyPercent)
    : accuracyPercent.toFixed(1).replace('.', ',');
  return `${formatted}%`;
}
