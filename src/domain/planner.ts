import type { EnemAreaKey } from './enemStructure';
import type { TopicStatus } from './progress';
import { normalizeTopicKey } from './topicList';
import type { AreaWeights } from './validation';
import { getMondayOfWeek, getWeekDays } from './weekDates';

export const MIN_BLOCK_MINUTES = 30;
export const MAX_WEEKDAY_BLOCKS = 3;
export const MAX_SATURDAY_REINFORCEMENT_BLOCKS = 2;

export const EMPTY_TOPICS_LABEL = 'Ainda sem tópicos';
export const ALL_TOPICS_DONE_LABEL =
  'Todos os tópicos já revisados ou dominados';
export const SUNDAY_BLOCK_TITLE = 'Simulado e Revisão';
export const SUNDAY_BLOCK_SUBTITLE =
  'Revisão da semana e simulado (sem matéria nova)';

export interface PlannerSubject {
  id: string;
  name: string;
  area: EnemAreaKey;
  color: string;
  position: number;
}

export interface PlannerTopic {
  id: string;
  subject_id: string;
  title: string;
  position: number;
  status: TopicStatus;
}

export interface GenerateWeeklyPlanInput {
  weekStart: string;
  dailyHours: number;
  areaWeights?: AreaWeights | null;
  subjects: readonly PlannerSubject[];
  topics: readonly PlannerTopic[];
}

export type PlanBlockKind =
  | 'estudo'
  | 'redacao'
  | 'reforco'
  | 'simulado_revisao';

export interface PlanBlock {
  id: string;
  kind: PlanBlockKind;
  dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  date: string;
  minutes: number;
  subjectId: string | null;
  subjectName: string;
  subjectColor: string | null;
  area: EnemAreaKey | null;
  topicId: string | null;
  topicLabel: string;
}

export interface PlannedDay {
  dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  date: string;
  weekdayName: string;
  label: string;
  totalMinutes: number;
  blocks: PlanBlock[];
}

export interface WeeklyPlan {
  weekStart: string;
  dailyMinutes: number;
  usesAreaWeights: boolean;
  days: PlannedDay[];
  totalBlocks: number;
  totalMinutes: number;
}

interface SubjectMetrics {
  subject: PlannerSubject;
  areaWeight: number;
  pendingCount: number;
  score: number;
}

function isRedacaoSubject(subject: PlannerSubject): boolean {
  return (
    subject.area === 'redacao' || normalizeTopicKey(subject.name) === 'redacao'
  );
}

function hasConfiguredAreaWeights(
  areaWeights: AreaWeights | null | undefined,
): boolean {
  if (!areaWeights) {
    return false;
  }

  return Object.values(areaWeights).some(
    (value) => typeof value === 'number' && Number.isFinite(value) && value > 0,
  );
}

function resolveAreaWeight(
  area: EnemAreaKey,
  areaWeights: AreaWeights | null | undefined,
  usesAreaWeights: boolean,
): number {
  if (!usesAreaWeights || !areaWeights) {
    return 1;
  }

  const configured = areaWeights[area];
  if (typeof configured !== 'number' || !Number.isFinite(configured)) {
    return 1;
  }

  return configured <= 0 ? 0.1 : configured;
}

/**
 * Divide totalMinutes em `count` blocos respeitando o mínimo de 30 minutos por bloco.
 * Qualquer resto de divisão vai para os primeiros blocos (maior prioridade).
 */
export function splitDailyMinutes(totalMinutes: number, count: number): number[] {
  if (totalMinutes <= 0 || count <= 0) {
    return [];
  }

  const effectiveTotal = Math.max(MIN_BLOCK_MINUTES, Math.round(totalMinutes));
  const maxAllowedBlocks = Math.max(
    1,
    Math.floor(effectiveTotal / MIN_BLOCK_MINUTES),
  );
  const blockCount = Math.min(count, maxAllowedBlocks);

  const base = Math.floor(effectiveTotal / blockCount);
  let remainder = effectiveTotal - base * blockCount;

  const result: number[] = [];
  for (let i = 0; i < blockCount; i += 1) {
    const extra = remainder > 0 ? 1 : 0;
    if (remainder > 0) {
      remainder -= 1;
    }
    result.push(base + extra);
  }

  return result;
}

function compareMetrics(a: SubjectMetrics, b: SubjectMetrics): number {
  if (b.score !== a.score) {
    return b.score - a.score;
  }
  if (b.pendingCount !== a.pendingCount) {
    return b.pendingCount - a.pendingCount;
  }
  if (b.areaWeight !== a.areaWeight) {
    return b.areaWeight - a.areaWeight;
  }
  if (a.subject.position !== b.subject.position) {
    return a.subject.position - b.subject.position;
  }
  return a.subject.name.localeCompare(b.subject.name, 'pt-BR');
}

function buildTopicsBySubject(
  topics: readonly PlannerTopic[],
): Map<string, PlannerTopic[]> {
  const map = new Map<string, PlannerTopic[]>();

  for (const topic of topics) {
    const list = map.get(topic.subject_id);
    if (list) {
      list.push(topic);
    } else {
      map.set(topic.subject_id, [topic]);
    }
  }

  for (const list of map.values()) {
    list.sort((a, b) => a.position - b.position);
  }

  return map;
}

function pickNextTopicForSubject(
  subjectId: string,
  topicsBySubject: Map<string, PlannerTopic[]>,
  cursors: Map<string, number>,
): { topicId: string | null; topicLabel: string } {
  const all = topicsBySubject.get(subjectId) ?? [];
  if (all.length === 0) {
    return { topicId: null, topicLabel: EMPTY_TOPICS_LABEL };
  }

  const cursor = cursors.get(subjectId) ?? 0;
  const notStarted = all.filter((topic) => topic.status === 'nao_iniciado');
  if (notStarted.length > 0) {
    const chosen = notStarted[cursor % notStarted.length];
    cursors.set(subjectId, cursor + 1);
    return chosen
      ? { topicId: chosen.id, topicLabel: chosen.title }
      : { topicId: null, topicLabel: EMPTY_TOPICS_LABEL };
  }

  const studied = all.filter((topic) => topic.status === 'estudado');
  if (studied.length > 0) {
    const chosen = studied[cursor % studied.length];
    cursors.set(subjectId, cursor + 1);
    return chosen
      ? { topicId: chosen.id, topicLabel: chosen.title }
      : { topicId: null, topicLabel: EMPTY_TOPICS_LABEL };
  }

  return { topicId: null, topicLabel: ALL_TOPICS_DONE_LABEL };
}

/**
 * Motor puro de geração do planejamento semanal do OmniStudy:
 * - Segunda a sexta: até 3 disciplinas por dia, mínimo de 30 min por bloco,
 *   priorizando peso da área e tópicos ainda não iniciados.
 * - Sábado: bloco fixo de Redação (se cadastrada) + até 2 disciplinas de reforço.
 * - Domingo: bloco único de Simulado e Revisão (sem matéria nova).
 * - Nunca inventa disciplinas nem tópicos.
 */
export function generateWeeklyPlan(input: GenerateWeeklyPlanInput): WeeklyPlan {
  const normalizedWeekStart = getMondayOfWeek(input.weekStart);

  if (
    input.subjects.length === 0 ||
    !Number.isFinite(input.dailyHours) ||
    input.dailyHours <= 0
  ) {
    return {
      weekStart: normalizedWeekStart,
      dailyMinutes: 0,
      usesAreaWeights: false,
      days: [],
      totalBlocks: 0,
      totalMinutes: 0,
    };
  }

  const dailyMinutes = Math.max(
    MIN_BLOCK_MINUTES,
    Math.round(input.dailyHours * 60),
  );
  const maxBlocksPerDay = Math.max(
    1,
    Math.floor(dailyMinutes / MIN_BLOCK_MINUTES),
  );
  const usesAreaWeights = hasConfiguredAreaWeights(input.areaWeights);

  const topicsBySubject = buildTopicsBySubject(input.topics);
  const sortedSubjects = [...input.subjects].sort((a, b) => {
    if (a.position !== b.position) {
      return a.position - b.position;
    }
    return a.name.localeCompare(b.name, 'pt-BR');
  });

  const redacaoSubject = sortedSubjects.find(isRedacaoSubject) ?? null;
  const nonRedacaoSubjects = sortedSubjects.filter(
    (subject) => subject.id !== redacaoSubject?.id,
  );
  // Se o usuário só cadastrou Redação, ela também compõe os dias úteis.
  const weekdaySubjects =
    nonRedacaoSubjects.length > 0 ? nonRedacaoSubjects : sortedSubjects;

  const metricsById = new Map<string, SubjectMetrics>();
  const weekdayMetrics: SubjectMetrics[] = [];

  for (const subject of sortedSubjects) {
    const subjectTopics = topicsBySubject.get(subject.id) ?? [];
    const pendingCount = subjectTopics.filter(
      (topic) => topic.status === 'nao_iniciado',
    ).length;
    const areaWeight = resolveAreaWeight(
      subject.area,
      input.areaWeights,
      usesAreaWeights,
    );
    const pendingFactor = 1 + Math.min(pendingCount, 20) * 0.15;
    const metric: SubjectMetrics = {
      subject,
      areaWeight,
      pendingCount,
      score: areaWeight * pendingFactor,
    };
    metricsById.set(subject.id, metric);
    if (weekdaySubjects.some((item) => item.id === subject.id)) {
      weekdayMetrics.push(metric);
    }
  }

  const scheduledCounts = new Map<string, number>();
  const topicCursors = new Map<string, number>();
  const weekDays = getWeekDays(normalizedWeekStart);
  const plannedDays: PlannedDay[] = [];

  for (const dayInfo of weekDays) {
    if (dayInfo.dayOfWeek >= 1 && dayInfo.dayOfWeek <= 5) {
      const slotsCount = Math.min(
        MAX_WEEKDAY_BLOCKS,
        weekdayMetrics.length,
        maxBlocksPerDay,
      );
      const minutesList = splitDailyMinutes(dailyMinutes, slotsCount);
      const usedToday = new Set<string>();
      const chosenForDay: SubjectMetrics[] = [];

      for (let slot = 0; slot < minutesList.length; slot += 1) {
        const candidates = weekdayMetrics.filter(
          (item) => !usedToday.has(item.subject.id),
        );
        if (candidates.length === 0) {
          break;
        }

        candidates.sort((a, b) => {
          const countA = scheduledCounts.get(a.subject.id) ?? 0;
          const countB = scheduledCounts.get(b.subject.id) ?? 0;
          const effectiveA = a.score / (countA + 1);
          const effectiveB = b.score / (countB + 1);

          if (Math.abs(effectiveB - effectiveA) > 1e-9) {
            return effectiveB - effectiveA;
          }
          if (countA !== countB) {
            return countA - countB;
          }
          return compareMetrics(a, b);
        });

        const winner = candidates[0];
        if (!winner) {
          break;
        }

        usedToday.add(winner.subject.id);
        scheduledCounts.set(
          winner.subject.id,
          (scheduledCounts.get(winner.subject.id) ?? 0) + 1,
        );
        chosenForDay.push(winner);
      }

      const blocks: PlanBlock[] = chosenForDay.map((entry, index) => {
        const suggestion = pickNextTopicForSubject(
          entry.subject.id,
          topicsBySubject,
          topicCursors,
        );
        return {
          id: `${dayInfo.date}-estudo-${index + 1}`,
          kind: 'estudo',
          dayOfWeek: dayInfo.dayOfWeek,
          date: dayInfo.date,
          minutes: minutesList[index] ?? MIN_BLOCK_MINUTES,
          subjectId: entry.subject.id,
          subjectName: entry.subject.name,
          subjectColor: entry.subject.color,
          area: entry.subject.area,
          topicId: suggestion.topicId,
          topicLabel: suggestion.topicLabel,
        };
      });

      plannedDays.push({
        ...dayInfo,
        totalMinutes: blocks.reduce((sum, block) => sum + block.minutes, 0),
        blocks,
      });
      continue;
    }

    if (dayInfo.dayOfWeek === 6) {
      const reinforcementPool = nonRedacaoSubjects
        .map((subject) => metricsById.get(subject.id))
        .filter((item): item is SubjectMetrics => item !== undefined)
        .sort(compareMetrics);

      const blocksToBuild: Array<{
        kind: 'redacao' | 'reforco';
        subject: PlannerSubject;
      }> = [];

      if (redacaoSubject) {
        blocksToBuild.push({ kind: 'redacao', subject: redacaoSubject });
        const maxReinforcements = Math.min(
          MAX_SATURDAY_REINFORCEMENT_BLOCKS,
          reinforcementPool.length,
          Math.max(0, maxBlocksPerDay - 1),
        );
        for (let i = 0; i < maxReinforcements; i += 1) {
          const item = reinforcementPool[i];
          if (item) {
            blocksToBuild.push({ kind: 'reforco', subject: item.subject });
          }
        }
      } else {
        const maxReinforcements = Math.min(
          MAX_SATURDAY_REINFORCEMENT_BLOCKS,
          reinforcementPool.length,
          maxBlocksPerDay,
        );
        for (let i = 0; i < maxReinforcements; i += 1) {
          const item = reinforcementPool[i];
          if (item) {
            blocksToBuild.push({ kind: 'reforco', subject: item.subject });
          }
        }
      }

      const minutesList = splitDailyMinutes(dailyMinutes, blocksToBuild.length);
      const blocks: PlanBlock[] = blocksToBuild.map((entry, index) => {
        const suggestion = pickNextTopicForSubject(
          entry.subject.id,
          topicsBySubject,
          topicCursors,
        );
        return {
          id: `${dayInfo.date}-${entry.kind}-${index + 1}`,
          kind: entry.kind,
          dayOfWeek: dayInfo.dayOfWeek,
          date: dayInfo.date,
          minutes: minutesList[index] ?? MIN_BLOCK_MINUTES,
          subjectId: entry.subject.id,
          subjectName: entry.subject.name,
          subjectColor: entry.subject.color,
          area: entry.subject.area,
          topicId: suggestion.topicId,
          topicLabel: suggestion.topicLabel,
        };
      });

      plannedDays.push({
        ...dayInfo,
        totalMinutes: blocks.reduce((sum, block) => sum + block.minutes, 0),
        blocks,
      });
      continue;
    }

    // Domingo: bloco único de Simulado e Revisão (sem matéria nova)
    const sundayBlock: PlanBlock = {
      id: `${dayInfo.date}-simulado-revisao`,
      kind: 'simulado_revisao',
      dayOfWeek: 7,
      date: dayInfo.date,
      minutes: dailyMinutes,
      subjectId: null,
      subjectName: SUNDAY_BLOCK_TITLE,
      subjectColor: null,
      area: null,
      topicId: null,
      topicLabel: SUNDAY_BLOCK_SUBTITLE,
    };

    plannedDays.push({
      ...dayInfo,
      totalMinutes: sundayBlock.minutes,
      blocks: [sundayBlock],
    });
  }

  const totalBlocks = plannedDays.reduce(
    (sum, day) => sum + day.blocks.length,
    0,
  );
  const totalMinutes = plannedDays.reduce(
    (sum, day) => sum + day.totalMinutes,
    0,
  );

  return {
    weekStart: normalizedWeekStart,
    dailyMinutes,
    usesAreaWeights,
    days: plannedDays,
    totalBlocks,
    totalMinutes,
  };
}
