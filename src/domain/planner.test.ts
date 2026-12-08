import { describe, expect, it } from 'vitest';
import {
  ALL_TOPICS_DONE_LABEL,
  EMPTY_TOPICS_LABEL,
  MIN_BLOCK_MINUTES,
  SUNDAY_BLOCK_TITLE,
  generateWeeklyPlan,
  splitDailyMinutes,
  type PlannerSubject,
  type PlannerTopic,
} from './planner';

const BASE_SUBJECTS: PlannerSubject[] = [
  {
    id: 'sub-mat',
    name: 'Matemática',
    area: 'matematica',
    color: '#007AFF',
    position: 0,
  },
  {
    id: 'sub-bio',
    name: 'Biologia',
    area: 'natureza',
    color: '#34C759',
    position: 1,
  },
  {
    id: 'sub-his',
    name: 'História',
    area: 'humanas',
    color: '#FF9500',
    position: 2,
  },
  {
    id: 'sub-por',
    name: 'Português',
    area: 'linguagens',
    color: '#AF52DE',
    position: 3,
  },
  {
    id: 'sub-red',
    name: 'Redação',
    area: 'redacao',
    color: '#FF2D55',
    position: 4,
  },
];

describe('planner', () => {
  it('devolve plano completamente vazio quando não há disciplinas (nunca inventa dados)', () => {
    const plan = generateWeeklyPlan({
      weekStart: '2026-12-07',
      dailyHours: 3,
      areaWeights: null,
      subjects: [],
      topics: [],
    });

    expect(plan.days).toEqual([]);
    expect(plan.totalBlocks).toBe(0);
    expect(plan.totalMinutes).toBe(0);
  });

  it('distribui no máximo 3 disciplinas por dia útil, respeitando mínimo de 30 min por bloco', () => {
    const plan3h = generateWeeklyPlan({
      weekStart: '2026-12-07',
      dailyHours: 3,
      areaWeights: null,
      subjects: BASE_SUBJECTS,
      topics: [],
    });

    expect(plan3h.days).toHaveLength(7);
    for (const day of plan3h.days.slice(0, 5)) {
      expect(day.blocks.length).toBeLessThanOrEqual(3);
      expect(day.blocks.length).toBe(3);
      expect(day.totalMinutes).toBe(180);
      // Sem disciplina repetida no mesmo dia
      const uniqueSubjects = new Set(day.blocks.map((b) => b.subjectId));
      expect(uniqueSubjects.size).toBe(day.blocks.length);
      for (const block of day.blocks) {
        expect(block.minutes).toBeGreaterThanOrEqual(MIN_BLOCK_MINUTES);
      }
    }

    // Com 1 hora por dia (60 min), no máximo 2 blocos de 30 min
    const plan1h = generateWeeklyPlan({
      weekStart: '2026-12-07',
      dailyHours: 1,
      areaWeights: null,
      subjects: BASE_SUBJECTS,
      topics: [],
    });

    for (const day of plan1h.days.slice(0, 5)) {
      expect(day.blocks.length).toBe(2);
      expect(day.blocks.every((b) => b.minutes === 30)).toBe(true);
    }

    // Com 0.5 hora (30 min), apenas 1 bloco de 30 min
    expect(splitDailyMinutes(30, 3)).toEqual([30]);
    expect(splitDailyMinutes(120, 3)).toEqual([40, 40, 40]);
  });

  it('reserva Redação fixa no sábado com até 2 reforços e Simulado/Revisão único no domingo', () => {
    const plan = generateWeeklyPlan({
      weekStart: '2026-12-07',
      dailyHours: 3,
      areaWeights: null,
      subjects: BASE_SUBJECTS,
      topics: [],
    });

    const saturday = plan.days[5];
    expect(saturday?.dayOfWeek).toBe(6);
    expect(saturday?.blocks[0]?.kind).toBe('redacao');
    expect(saturday?.blocks[0]?.subjectId).toBe('sub-red');
    expect(saturday?.blocks).toHaveLength(3); // Redação + 2 reforços
    expect(saturday?.blocks[1]?.kind).toBe('reforco');
    expect(saturday?.blocks[2]?.kind).toBe('reforco');
    expect(saturday?.totalMinutes).toBe(180);

    const sunday = plan.days[6];
    expect(sunday?.dayOfWeek).toBe(7);
    expect(sunday?.blocks).toHaveLength(1);
    expect(sunday?.blocks[0]?.kind).toBe('simulado_revisao');
    expect(sunday?.blocks[0]?.subjectName).toBe(SUNDAY_BLOCK_TITLE);
    expect(sunday?.blocks[0]?.topicId).toBeNull();
    expect(sunday?.blocks[0]?.minutes).toBe(180);
  });

  it('funciona no sábado quando Redação não está cadastrada (até 2 reforços sem inventar Redação)', () => {
    const withoutRedacao = BASE_SUBJECTS.filter((s) => s.area !== 'redacao');
    const plan = generateWeeklyPlan({
      weekStart: '2026-12-07',
      dailyHours: 2,
      areaWeights: null,
      subjects: withoutRedacao,
      topics: [],
    });

    const saturday = plan.days[5];
    expect(saturday?.blocks).toHaveLength(2);
    expect(saturday?.blocks.every((b) => b.kind === 'reforco')).toBe(true);
    expect(saturday?.blocks.some((b) => b.area === 'redacao')).toBe(false);
    expect(saturday?.totalMinutes).toBe(120);
  });

  it('prioriza áreas com maior peso quando areaWeights é informado e distribui igual sem pesos', () => {
    const withWeights = generateWeeklyPlan({
      weekStart: '2026-12-07',
      dailyHours: 3,
      areaWeights: {
        matematica: 5,
        natureza: 2,
        humanas: 1,
        linguagens: 1,
        redacao: 2,
      },
      subjects: BASE_SUBJECTS,
      topics: [],
    });

    const weekdayBlocks = withWeights.days.slice(0, 5).flatMap((d) => d.blocks);
    const countBySubject = (id: string) =>
      weekdayBlocks.filter((b) => b.subjectId === id).length;

    expect(withWeights.usesAreaWeights).toBe(true);
    expect(countBySubject('sub-mat')).toBeGreaterThan(
      countBySubject('sub-his'),
    );
    expect(countBySubject('sub-mat')).toBeGreaterThan(
      countBySubject('sub-por'),
    );

    // Sem pesos e sem tópicos: distribuição equilibrada entre as 4 disciplinas de seg-sex
    const withoutWeights = generateWeeklyPlan({
      weekStart: '2026-12-07',
      dailyHours: 2, // 2 blocos/dia * 5 dias = 10 blocos
      areaWeights: null,
      subjects: BASE_SUBJECTS,
      topics: [],
    });

    const noWeightBlocks = withoutWeights.days
      .slice(0, 5)
      .flatMap((d) => d.blocks);
    const counts = ['sub-mat', 'sub-bio', 'sub-his', 'sub-por'].map(
      (id) => noWeightBlocks.filter((b) => b.subjectId === id).length,
    );
    expect(withoutWeights.usesAreaWeights).toBe(false);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });

  it('prioriza disciplinas com mais tópicos nao_iniciado quando pesos são iguais', () => {
    const topics: PlannerTopic[] = Array.from({ length: 10 }, (_, idx) => ({
      id: `bio-${idx + 1}`,
      subject_id: 'sub-bio',
      title: `Biologia ${idx + 1}`,
      position: idx,
      status: 'nao_iniciado',
    }));

    const plan = generateWeeklyPlan({
      weekStart: '2026-12-07',
      dailyHours: 2,
      areaWeights: null,
      subjects: BASE_SUBJECTS,
      topics,
    });

    const weekdayBlocks = plan.days.slice(0, 5).flatMap((d) => d.blocks);
    const bioCount = weekdayBlocks.filter(
      (b) => b.subjectId === 'sub-bio',
    ).length;
    const hisCount = weekdayBlocks.filter(
      (b) => b.subjectId === 'sub-his',
    ).length;

    expect(bioCount).toBeGreaterThan(hisCount);
  });

  it('sugere próximo tópico nao_iniciado na ordem, cai para estudado ou mostra Ainda sem tópicos', () => {
    const topics: PlannerTopic[] = [
      // Matemática: 2 nao_iniciado em ordem (position 0 e 1) e 1 dominado
      {
        id: 't-mat-dom',
        subject_id: 'sub-mat',
        title: 'Aritmética',
        position: 0,
        status: 'dominado',
      },
      {
        id: 't-mat-2',
        subject_id: 'sub-mat',
        title: 'Funções do 2º grau',
        position: 2,
        status: 'nao_iniciado',
      },
      {
        id: 't-mat-1',
        subject_id: 'sub-mat',
        title: 'Funções do 1º grau',
        position: 1,
        status: 'nao_iniciado',
      },
      // Biologia: todos já iniciados -> cai para estudado
      {
        id: 't-bio-est',
        subject_id: 'sub-bio',
        title: 'Citologia',
        position: 0,
        status: 'estudado',
      },
      // História: todos revisados/dominados
      {
        id: 't-his-rev',
        subject_id: 'sub-his',
        title: 'Brasil Colônia',
        position: 0,
        status: 'revisado',
      },
      // Português e Redação: sem tópicos
    ];

    const plan = generateWeeklyPlan({
      weekStart: '2026-12-07',
      dailyHours: 3,
      areaWeights: null,
      subjects: BASE_SUBJECTS,
      topics,
    });

    const allBlocks = plan.days.flatMap((d) => d.blocks);

    const matBlocks = allBlocks.filter((b) => b.subjectId === 'sub-mat');
    expect(matBlocks[0]?.topicId).toBe('t-mat-1');
    expect(matBlocks[0]?.topicLabel).toBe('Funções do 1º grau');
    expect(matBlocks[1]?.topicId).toBe('t-mat-2');
    expect(matBlocks[1]?.topicLabel).toBe('Funções do 2º grau');

    const bioBlock = allBlocks.find((b) => b.subjectId === 'sub-bio');
    expect(bioBlock?.topicId).toBe('t-bio-est');
    expect(bioBlock?.topicLabel).toBe('Citologia');

    const hisBlock = allBlocks.find((b) => b.subjectId === 'sub-his');
    expect(hisBlock?.topicId).toBeNull();
    expect(hisBlock?.topicLabel).toBe(ALL_TOPICS_DONE_LABEL);

    const porBlock = allBlocks.find((b) => b.subjectId === 'sub-por');
    expect(porBlock?.topicId).toBeNull();
    expect(porBlock?.topicLabel).toBe(EMPTY_TOPICS_LABEL);
  });

  it('funciona mesmo quando o usuário cadastrou apenas 1 disciplina sem inventar outras', () => {
    const onlyOne: PlannerSubject[] = [
      {
        id: 'sub-mat',
        name: 'Matemática',
        area: 'matematica',
        color: '#007AFF',
        position: 0,
      },
    ];

    const plan = generateWeeklyPlan({
      weekStart: '2026-12-07',
      dailyHours: 2,
      areaWeights: null,
      subjects: onlyOne,
      topics: [],
    });

    for (const day of plan.days.slice(0, 6)) {
      expect(day.blocks).toHaveLength(1);
      expect(day.blocks[0]?.subjectId).toBe('sub-mat');
      expect(day.blocks[0]?.minutes).toBe(120);
      expect(day.blocks[0]?.topicLabel).toBe(EMPTY_TOPICS_LABEL);
    }
    expect(plan.days[6]?.blocks[0]?.kind).toBe('simulado_revisao');
  });
});
