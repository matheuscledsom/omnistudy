import { describe, expect, it } from 'vitest';
import { accuracyBand } from './accuracy';

describe('accuracyBand', () => {
  it('devolve vermelho para percentuais abaixo de 70', () => {
    expect(accuracyBand(0)).toBe('vermelho');
    expect(accuracyBand(69)).toBe('vermelho');
    expect(accuracyBand(69.9)).toBe('vermelho');
  });

  it('devolve amarelo para percentuais de 70 a 80 (inclusive)', () => {
    expect(accuracyBand(70)).toBe('amarelo');
    expect(accuracyBand(75)).toBe('amarelo');
    expect(accuracyBand(80)).toBe('amarelo');
  });

  it('devolve verde para percentuais acima de 80', () => {
    expect(accuracyBand(80.1)).toBe('verde');
    expect(accuracyBand(81)).toBe('verde');
    expect(accuracyBand(100)).toBe('verde');
  });

  it('rejeita valores não numéricos ou infinitos', () => {
    expect(() => accuracyBand(Number.NaN)).toThrow(RangeError);
    expect(() => accuracyBand(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});
