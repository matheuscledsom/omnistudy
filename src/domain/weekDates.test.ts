import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatDayLabel,
  formatWeekRange,
  getMondayOfWeek,
  getWeekDays,
} from './weekDates';

describe('weekDates', () => {
  it('encontra a segunda-feira correta para qualquer dia da semana', () => {
    // 2026-12-07 é segunda-feira; 2026-12-13 é domingo
    expect(getMondayOfWeek('2026-12-07')).toBe('2026-12-07');
    expect(getMondayOfWeek('2026-12-09')).toBe('2026-12-07');
    expect(getMondayOfWeek('2026-12-12')).toBe('2026-12-07');
    expect(getMondayOfWeek('2026-12-13')).toBe('2026-12-07');
  });

  it('atravessa virada de mês e de ano no fuso local sem erro', () => {
    // 2026-12-06 é domingo da semana que começou em 30/11/2026
    expect(getMondayOfWeek('2026-12-06')).toBe('2026-11-30');
    // 2027-01-01 é sexta-feira da semana que começou em 28/12/2026
    expect(getMondayOfWeek('2027-01-01')).toBe('2026-12-28');
    // Também aceita objeto Date local
    expect(getMondayOfWeek(new Date(2026, 11, 10, 23, 30, 0))).toBe(
      '2026-12-07',
    );
  });

  it('gera exatamente 7 dias consecutivos de segunda a domingo', () => {
    const days = getWeekDays('2026-12-07');

    expect(days).toHaveLength(7);
    expect(days.map((d) => d.dayOfWeek)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(days.map((d) => d.date)).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]);
    expect(days[0]?.weekdayName).toBe('Segunda');
    expect(days[5]?.weekdayName).toBe('Sábado');
    expect(days[6]?.weekdayName).toBe('Domingo');
  });

  it('formata rótulo do dia e intervalo da semana em português', () => {
    expect(formatDayLabel('2026-12-07')).toBe('Segunda, 07/12');
    expect(formatDayLabel('2026-12-12')).toBe('Sábado, 12/12');
    expect(formatDayLabel('2026-12-13')).toBe('Domingo, 13/12');
    expect(formatWeekRange('2026-12-07')).toBe('07/12 a 13/12');
    expect(addDays('2026-12-07', 7)).toBe('2026-12-14');
  });

  it('rejeita datas inválidas ou inexistentes', () => {
    expect(() => getMondayOfWeek('2026-02-30')).toThrow(RangeError);
    expect(() => formatDayLabel('07/12/2026')).toThrow(RangeError);
  });
});
