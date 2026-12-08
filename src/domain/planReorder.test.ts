import { describe, expect, it } from 'vitest';
import {
  countDistinctSubjectsForDate,
  mapPlannerBlockKindToPlanItemKind,
  movePlanItem,
  type ReorderablePlanItem,
} from './planReorder';

const SAMPLE_ITEMS: ReorderablePlanItem[] = [
  {
    id: 'item-1',
    planned_date: '2026-12-07',
    subject_id: 'sub-mat',
    status: 'pendente',
    position: 0,
  },
  {
    id: 'item-2',
    planned_date: '2026-12-07',
    subject_id: 'sub-bio',
    status: 'pendente',
    position: 1,
  },
  {
    id: 'item-3',
    planned_date: '2026-12-07',
    subject_id: 'sub-his',
    status: 'em_andamento',
    position: 2,
  },
  {
    id: 'item-4',
    planned_date: '2026-12-08',
    subject_id: 'sub-fis',
    status: 'pendente',
    position: 0,
  },
  {
    id: 'item-5',
    planned_date: '2026-12-13',
    subject_id: null,
    status: 'concluido',
    position: 0,
  },
];

describe('planReorder', () => {
  it('conta disciplinas distintas por dia ignorando blocos sem disciplina (simulado geral)', () => {
    expect(countDistinctSubjectsForDate(SAMPLE_ITEMS, '2026-12-07')).toBe(3);
    expect(countDistinctSubjectsForDate(SAMPLE_ITEMS, '2026-12-08')).toBe(1);
    expect(countDistinctSubjectsForDate(SAMPLE_ITEMS, '2026-12-13')).toBe(0);

    // Duas vezes a mesma disciplina no mesmo dia conta como 1
    const repeated: ReorderablePlanItem[] = [
      {
        id: 'a',
        planned_date: '2026-12-07',
        subject_id: 'sub-mat',
        status: 'pendente',
        position: 0,
      },
      {
        id: 'b',
        planned_date: '2026-12-07',
        subject_id: 'sub-mat',
        status: 'pendente',
        position: 1,
      },
    ];
    expect(countDistinctSubjectsForDate(repeated, '2026-12-07')).toBe(1);
  });

  it('reordena blocos dentro do mesmo dia sem gerar aviso', () => {
    const result = movePlanItem(SAMPLE_ITEMS, {
      itemId: 'item-3',
      mode: 'day',
      targetDate: '2026-12-07',
      targetIndex: 0,
    });

    const monday = result.items.filter(
      (item) => item.planned_date === '2026-12-07',
    );
    expect(monday.map((i) => i.id)).toEqual(['item-3', 'item-1', 'item-2']);
    expect(monday.map((i) => i.position)).toEqual([0, 1, 2]);
    expect(result.exceedsDailySubjectLimit).toBe(false);
    expect(result.warning).toBeNull();
    expect(result.changed).toHaveLength(3);
  });

  it('move bloco entre dias e alerta quando ultrapassa 3 disciplinas distintas sem bloquear', () => {
    const result = movePlanItem(SAMPLE_ITEMS, {
      itemId: 'item-4',
      mode: 'day',
      targetDate: '2026-12-07',
      targetIndex: 3,
    });

    const moved = result.items.find((item) => item.id === 'item-4');
    expect(moved?.planned_date).toBe('2026-12-07');
    expect(moved?.position).toBe(3);
    expect(result.distinctSubjectsInTargetDay).toBe(4);
    expect(result.exceedsDailySubjectLimit).toBe(true);
    expect(result.warning).toContain('4 disciplinas');
  });

  it('move bloco entre colunas do kanban preservando a data planejada e reindexando posições', () => {
    const result = movePlanItem(SAMPLE_ITEMS, {
      itemId: 'item-1',
      mode: 'kanban',
      targetStatus: 'concluido',
      targetIndex: 0,
    });

    const moved = result.items.find((item) => item.id === 'item-1');
    expect(moved?.status).toBe('concluido');
    expect(moved?.planned_date).toBe('2026-12-07');
    expect(moved?.position).toBe(0);

    const item5 = result.items.find((item) => item.id === 'item-5');
    expect(item5?.status).toBe('concluido');
    expect(item5?.position).toBe(1);
    expect(result.changed.some((c) => c.id === 'item-1')).toBe(true);
  });

  it('mapeia tipos do motor semanal para os tipos aceitos em plan_items', () => {
    expect(mapPlannerBlockKindToPlanItemKind('estudo')).toBe('estudo');
    expect(mapPlannerBlockKindToPlanItemKind('redacao')).toBe('redacao');
    expect(mapPlannerBlockKindToPlanItemKind('reforco')).toBe('revisao');
    expect(mapPlannerBlockKindToPlanItemKind('simulado_revisao')).toBe(
      'simulado',
    );
  });
});
