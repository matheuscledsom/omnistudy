import { describe, expect, it } from 'vitest';
import {
  daysUntil,
  formatCountdownMessage,
  formatIsoDatePtBr,
} from './countdown';

describe('countdown', () => {
  it('devolve a_definir quando a data é nula ou vazia', () => {
    expect(daysUntil(null, '2026-12-03')).toEqual({
      status: 'a_definir',
      days: null,
    });
    expect(daysUntil('', '2026-12-03')).toEqual({
      status: 'a_definir',
      days: null,
    });
  });

  it('devolve futura com a contagem exata de dias', () => {
    expect(daysUntil('2026-12-10', '2026-12-03')).toEqual({
      status: 'futura',
      days: 7,
    });
    expect(daysUntil('2027-11-07', '2026-12-03')).toEqual({
      status: 'futura',
      days: 339,
    });
  });

  it('devolve hoje quando as datas coincidem', () => {
    expect(daysUntil('2027-11-07', '2027-11-07')).toEqual({
      status: 'hoje',
      days: 0,
    });
  });

  it('devolve passada com a quantidade de dias decorridos', () => {
    expect(daysUntil('2026-11-30', '2026-12-03')).toEqual({
      status: 'passada',
      days: 3,
    });
  });

  it('formata as mensagens esperadas para a tela Início', () => {
    expect(formatCountdownMessage({ status: 'a_definir', days: null })).toBe(
      'Data da prova a definir',
    );
    expect(formatCountdownMessage({ status: 'futura', days: 1 })).toBe(
      'Falta 1 dia',
    );
    expect(formatCountdownMessage({ status: 'futura', days: 42 })).toBe(
      'Faltam 42 dias',
    );
    expect(formatCountdownMessage({ status: 'hoje', days: 0 })).toBe('É hoje');
    expect(formatCountdownMessage({ status: 'passada', days: 2 })).toBe(
      'A data já passou, atualize em Ajustes',
    );
    expect(formatIsoDatePtBr('2027-11-07')).toBe('07/11/2027');
  });
});
