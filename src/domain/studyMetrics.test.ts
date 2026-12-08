import { describe, expect, it } from 'vitest';
import {
  computeElapsedSeconds,
  elapsedSecondsToMinutes,
  filterLogsByPeriod,
  formatAccuracyPercent,
  formatDurationHoursMinutes,
  formatTimerDisplay,
  groupLogsBySubject,
  summarizeStudyLogs,
  trafficLightForAccuracy,
  type StudyLogMetricLike,
  type StudySubjectLike,
} from './studyMetrics';

describe('studyMetrics', () => {
  it('calcula segundos decorridos por timestamp real, inclusive com pausas e retorno de segundo plano', () => {
    const start = 1_000_000;

    // 15 minutos rodando sem pausa
    expect(
      computeElapsedSeconds({
        startedAtMs: start,
        pausedTotalMs: 0,
        pausedAtMs: null,
        nowMs: start + 15 * 60 * 1000,
      }),
    ).toBe(900);

    // Pausado após 10 min; mesmo 1 hora depois, continua travado em 600s
    const pausedAt = start + 10 * 60 * 1000;
    expect(
      computeElapsedSeconds({
        startedAtMs: start,
        pausedTotalMs: 0,
        pausedAtMs: pausedAt,
        nowMs: pausedAt + 60 * 60 * 1000,
      }),
    ).toBe(600);

    // Retomou depois de 5 min pausado e estudou mais 20 min -> total 30 min (1800s)
    expect(
      computeElapsedSeconds({
        startedAtMs: start,
        pausedTotalMs: 5 * 60 * 1000,
        pausedAtMs: null,
        nowMs: start + 35 * 60 * 1000,
      }),
    ).toBe(1800);

    // Sem início -> 0
    expect(
      computeElapsedSeconds({
        startedAtMs: null,
        pausedTotalMs: 0,
        pausedAtMs: null,
        nowMs: start,
      }),
    ).toBe(0);

    expect(formatTimerDisplay(0)).toBe('00:00:00');
    expect(formatTimerDisplay(3665)).toBe('01:01:05');
    expect(elapsedSecondsToMinutes(12)).toBe(1);
    expect(elapsedSecondsToMinutes(1800)).toBe(30);
  });

  it('resume logs e devolve accuracyPercent null quando totalQuestions é 0 (nunca 0%)', () => {
    expect(summarizeStudyLogs([])).toEqual({
      sessionCount: 0,
      totalMinutes: 0,
      totalQuestions: 0,
      totalCorrect: 0,
      accuracyPercent: null,
    });

    expect(
      summarizeStudyLogs([
        { duration_minutes: 45, questions_total: 0, questions_correct: 0 },
      ]),
    ).toEqual({
      sessionCount: 1,
      totalMinutes: 45,
      totalQuestions: 0,
      totalCorrect: 0,
      accuracyPercent: null,
    });

    expect(
      summarizeStudyLogs([
        { duration_minutes: 60, questions_total: 20, questions_correct: 15 },
        { duration_minutes: 30, questions_total: 10, questions_correct: 9 },
      ]),
    ).toEqual({
      sessionCount: 2,
      totalMinutes: 90,
      totalQuestions: 30,
      totalCorrect: 24,
      accuracyPercent: 80,
    });
  });

  it('classifica o semáforo corretamente em todos os limites', () => {
    expect(trafficLightForAccuracy(null)).toBe('sem_dados');
    expect(trafficLightForAccuracy(0)).toBe('vermelho');
    expect(trafficLightForAccuracy(69.9)).toBe('vermelho');
    expect(trafficLightForAccuracy(70)).toBe('amarelo');
    expect(trafficLightForAccuracy(80)).toBe('amarelo');
    expect(trafficLightForAccuracy(80.1)).toBe('verde');
    expect(trafficLightForAccuracy(100)).toBe('verde');
  });

  it('agrupa por disciplina sem inventar dados para disciplinas sem registro', () => {
    const subjects: StudySubjectLike[] = [
      { id: 'sub-mat', name: 'Matemática', color: '#007AFF' },
      { id: 'sub-bio', name: 'Biologia', color: '#34C759' },
      { id: 'sub-his', name: 'História', color: '#FF9500' },
    ];

    const logs: StudyLogMetricLike[] = [
      {
        subject_id: 'sub-mat',
        duration_minutes: 40,
        questions_total: 10,
        questions_correct: 9,
      },
      {
        subject_id: 'sub-mat',
        duration_minutes: 50,
        questions_total: 10,
        questions_correct: 8,
      },
      {
        subject_id: 'sub-bio',
        duration_minutes: 30,
        questions_total: 0,
        questions_correct: 0,
      },
    ];

    const grouped = groupLogsBySubject(logs, subjects);

    // História não tem sessões -> não aparece inventada
    expect(grouped).toHaveLength(2);
    expect(grouped[0]).toEqual({
      subjectId: 'sub-mat',
      subjectName: 'Matemática',
      subjectColor: '#007AFF',
      sessionCount: 2,
      totalMinutes: 90,
      totalQuestions: 20,
      totalCorrect: 17,
      accuracyPercent: 85,
      trafficLight: 'verde',
    });
    expect(grouped[1]).toEqual({
      subjectId: 'sub-bio',
      subjectName: 'Biologia',
      subjectColor: '#34C759',
      sessionCount: 1,
      totalMinutes: 30,
      totalQuestions: 0,
      totalCorrect: 0,
      accuracyPercent: null,
      trafficLight: 'sem_dados',
    });
  });

  it('filtra logs por período e formata duração e percentual corretamente', () => {
    const today = '2026-12-09'; // quarta-feira; segunda da semana = 2026-12-07
    const logs = [
      { id: '1', studied_date: '2026-12-09' },
      { id: '2', studied_date: '2026-12-07' },
      { id: '3', studied_date: '2026-11-20' },
      { id: '4', studied_date: '2026-10-01' },
    ];

    expect(filterLogsByPeriod(logs, 'week', today).map((l) => l.id)).toEqual([
      '1',
      '2',
    ]);
    expect(
      filterLogsByPeriod(logs, 'last_30_days', today).map((l) => l.id),
    ).toEqual(['1', '2', '3']);
    expect(filterLogsByPeriod(logs, 'all', today).map((l) => l.id)).toEqual([
      '1',
      '2',
      '3',
      '4',
    ]);

    expect(formatDurationHoursMinutes(45)).toBe('45min');
    expect(formatDurationHoursMinutes(60)).toBe('1h 0min');
    expect(formatDurationHoursMinutes(135)).toBe('2h 15min');
    expect(formatAccuracyPercent(null)).toBe('Ainda sem dados');
    expect(formatAccuracyPercent(75)).toBe('75%');
    expect(formatAccuracyPercent(66.7)).toBe('66,7%');
  });
});
