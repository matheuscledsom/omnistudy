import { describe, expect, it } from 'vitest';
import { progressByStatus, subjectProgress } from './progress';

describe('progressByStatus', () => {
  it('devolve null quando não há tópicos (nunca 0%)', () => {
    expect(progressByStatus([])).toBeNull();
  });

  it('calcula percentuais acumulados corretamente', () => {
    const result = progressByStatus([
      { status: 'nao_iniciado' },
      { status: 'estudado' },
      { status: 'revisado' },
      { status: 'dominado' },
    ]);

    expect(result).toEqual({
      total: 4,
      estudadoCount: 3,
      revisadoCount: 2,
      dominadoCount: 1,
      estudado: 75,
      revisado: 50,
      dominado: 25,
    });
  });

  it('devolve 0% real quando existem tópicos mas todos estão não iniciados', () => {
    const result = progressByStatus([
      { status: 'nao_iniciado' },
      { status: 'nao_iniciado' },
    ]);

    expect(result).toEqual({
      total: 2,
      estudadoCount: 0,
      revisadoCount: 0,
      dominadoCount: 0,
      estudado: 0,
      revisado: 0,
      dominado: 0,
    });
  });

  it('devolve 100% em todos os níveis quando todos os tópicos estão dominados', () => {
    const result = progressByStatus([
      { status: 'dominado' },
      { status: 'dominado' },
    ]);

    expect(result).toEqual({
      total: 2,
      estudadoCount: 2,
      revisadoCount: 2,
      dominadoCount: 2,
      estudado: 100,
      revisado: 100,
      dominado: 100,
    });
  });
});

describe('subjectProgress', () => {
  it('devolve { done: 0, total: 0 } quando a disciplina não tem tópicos', () => {
    expect(subjectProgress([])).toEqual({ done: 0, total: 0 });
  });

  it('conta como concluído tudo que não é nao_iniciado', () => {
    expect(
      subjectProgress([
        { status: 'nao_iniciado' },
        { status: 'estudado' },
        { status: 'revisado' },
        { status: 'dominado' },
      ]),
    ).toEqual({ done: 3, total: 4 });
  });
});
