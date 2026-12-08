import { describe, expect, it } from 'vitest';
import {
  examInputSchema,
  firstZodError,
  libraryFileInputSchema,
  parsePtBrNumber,
  planItemInputSchema,
  studyLogInputSchema,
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

  it('valida blocos do planejamento (plan_items)', () => {
    const validStudy = planItemInputSchema.safeParse({
      week_start: '2026-12-07',
      planned_date: '2026-12-07',
      subject_id: '11111111-1111-4111-8111-111111111111',
      topic_id: null,
      planned_minutes: 60,
      kind: 'estudo',
    });
    expect(validStudy.success).toBe(true);

    const validSundaySimulado = planItemInputSchema.safeParse({
      week_start: '2026-12-07',
      planned_date: '2026-12-13',
      subject_id: null,
      topic_id: null,
      planned_minutes: 180,
      kind: 'simulado',
    });
    expect(validSundaySimulado.success).toBe(true);

    const studyWithoutSubject = planItemInputSchema.safeParse({
      week_start: '2026-12-07',
      planned_date: '2026-12-07',
      subject_id: null,
      planned_minutes: 60,
      kind: 'estudo',
    });
    expect(studyWithoutSubject.success).toBe(false);

    const tooLongMinutes = planItemInputSchema.safeParse({
      week_start: '2026-12-07',
      planned_date: '2026-12-07',
      subject_id: '11111111-1111-4111-8111-111111111111',
      planned_minutes: 961,
      kind: 'estudo',
    });
    expect(tooLongMinutes.success).toBe(false);
  });

  it('valida registros de sessão de estudo (study_logs)', () => {
    const valid = studyLogInputSchema.safeParse({
      studied_date: '2026-12-07',
      subject_id: '11111111-1111-4111-8111-111111111111',
      duration_minutes: 45,
      questions_total: 10,
      questions_correct: 8,
      notes: '  Revisão de funções  ',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.notes).toBe('Revisão de funções');
      expect(valid.data.topic_id).toBeNull();
    }

    const correctExceedsTotal = studyLogInputSchema.safeParse({
      studied_date: '2026-12-07',
      subject_id: '11111111-1111-4111-8111-111111111111',
      duration_minutes: 30,
      questions_total: 5,
      questions_correct: 6,
    });
    expect(correctExceedsTotal.success).toBe(false);

    const zeroMinutes = studyLogInputSchema.safeParse({
      studied_date: '2026-12-07',
      subject_id: '11111111-1111-4111-8111-111111111111',
      duration_minutes: 0,
    });
    expect(zeroMinutes.success).toBe(false);
  });

  it('valida metadados de PDF da biblioteca (library_files)', () => {
    const valid = libraryFileInputSchema.safeParse({
      title: '  Prova ENEM 2024  ',
      category: 'prova',
      subject_id: null,
      exam_year: 2024,
    });
    expect(valid.success).toBe(true);

    const badYear = libraryFileInputSchema.safeParse({
      title: 'Prova antiga',
      category: 'prova',
      exam_year: 1990,
    });
    expect(badYear.success).toBe(false);
  });
});
