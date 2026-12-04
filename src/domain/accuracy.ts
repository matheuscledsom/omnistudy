export type AccuracyBand = 'vermelho' | 'amarelo' | 'verde';

/**
 * Classifica o percentual de acerto nas faixas do semáforo do OmniStudy:
 * - abaixo de 70: "vermelho"
 * - de 70 até 80 (inclusive): "amarelo"
 * - acima de 80: "verde"
 */
export function accuracyBand(percent: number): AccuracyBand {
  if (!Number.isFinite(percent)) {
    throw new RangeError('O percentual precisa ser um número válido.');
  }

  if (percent < 70) {
    return 'vermelho';
  }

  if (percent <= 80) {
    return 'amarelo';
  }

  return 'verde';
}
