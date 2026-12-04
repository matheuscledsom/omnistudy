import { describe, expect, it } from 'vitest';
import {
  examInputSchema,
  firstZodError,
  parsePtBrNumber,
  subjectInputSchema,
  topicTitleSchema,
} from './validation';

describe('validation', () => {
  it('valida dados completos ou mínimos da prova', () => {
    const minimal = examInputSchema.safeParse({
      name: '  ENEM 2027  ',
      exam_date: null,
      daily_hours: 2.5,
      target_course: '',
      area_weights: {},
    });

    expect(minimal.success).toBe(true);
    if (minimal.success) {
      expect(minimal.data).toEqual({
        name: 'ENEM 2027',
        exam_date: null,
        daily_hours: 2.5,
        target_course: null,
        area_weights: null,
      });
    }

    const withWeights = examInputSchema.safeParse({
      name: 'ENEM 2027',
      exam_date: '2027-11-07',
      daily_hours: 4,
      target_course: 'Medicina',
      area_weights: { natureza: 3, redacao: 2.5, humanas: 0 },
    });

    expect(withWeights.success).toBe(true);
    if (withWeights.success) {
      expect(withWeights.data.area_weights).toEqual({
        natureza: 3,
        redacao: 2.5,
        humanas: 0,
      });
    }
  });

  it('rejeita prova com nome vazio, horas fora de 0.5 a 16 ou peso negativo', () => {
    const emptyName = examInputSchema.safeParse({
      name: '   ',
      exam_date: null,
      daily_hours: 2,
      target_course: null,
      area_weights: null,
    });
    expect(emptyName.success).toBe(false);
    if (!emptyName.success) {
      expect(firstZodError(emptyName.error)).toContain('nome');
    }

    const tooFewHours = examInputSchema.safeParse({
      name: 'ENEM 2027',
      exam_date: null,
      daily_hours: 0.25,
      target_course: null,
      area_weights: null,
    });
    expect(tooFewHours.success).toBe(false);

    const tooManyHours = examInputSchema.safeParse({
      name: 'ENEM 2027',
      exam_date: null,
      daily_hours: 17,
      target_course: null,
      area_weights: null,
    });
    expect(tooManyHours.success).toBe(false);

    const negativeWeight = examInputSchema.safeParse({
      name: 'ENEM 2027',
      exam_date: null,
      daily_hours: 3,
      target_course: null,
      area_weights: { matematica: -1 },
    });
    expect(negativeWeight.success).toBe(false);

    const invalidDate = examInputSchema.safeParse({
      name: 'ENEM 2027',
      exam_date: '2027-02-30',
      daily_hours: 3,
      target_course: null,
      area_weights: null,
    });
    expect(invalidDate.success).toBe(false);
  });

  it('valida disciplina e rejeita área inválida ou nome vazio', () => {
    const ok = subjectInputSchema.safeParse({
      name: 'Biologia',
      area: 'natureza',
      color: '#34C759',
    });
    expect(ok.success).toBe(true);

    const badArea = subjectInputSchema.safeParse({
      name: 'Biologia',
      area: 'outra',
      color: '#34C759',
    });
    expect(badArea.success).toBe(false);

    const emptyTopic = topicTitleSchema.safeParse('   ');
    expect(emptyTopic.success).toBe(false);
  });

  it('converte números com vírgula ou ponto corretamente', () => {
    expect(parsePtBrNumber('')).toBeNull();
    expect(parsePtBrNumber('2,5')).toBe(2.5);
    expect(parsePtBrNumber('3.5')).toBe(3.5);
    expect(Number.isNaN(parsePtBrNumber('abc'))).toBe(true);
  });
});
