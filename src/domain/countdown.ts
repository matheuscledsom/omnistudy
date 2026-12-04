export type CountdownStatus = 'a_definir' | 'futura' | 'hoje' | 'passada';

export type CountdownResult =
  | { status: 'a_definir'; days: null }
  | { status: 'hoje'; days: 0 }
  | { status: 'futura'; days: number }
  | { status: 'passada'; days: number };

const MS_PER_DAY = 86_400_000;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function toUtcDayTimestamp(input: string | Date): number | null {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      return null;
    }
    return Date.UTC(input.getFullYear(), input.getMonth(), input.getDate());
  }

  const trimmed = input.trim();
  const match = ISO_DATE_PATTERN.exec(trimmed);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const timestamp = Date.UTC(year, month - 1, day);
  const check = new Date(timestamp);

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return timestamp;
}

/**
 * Calcula a diferença em dias corridos entre a data da prova e "hoje",
 * sem sofrer deslocamento de fuso horário.
 */
export function daysUntil(
  examDate: string | Date | null | undefined,
  today: string | Date = new Date(),
): CountdownResult {
  if (!examDate) {
    return { status: 'a_definir', days: null };
  }

  const examMs = toUtcDayTimestamp(examDate);
  const todayMs = toUtcDayTimestamp(today);

  if (examMs === null || todayMs === null) {
    return { status: 'a_definir', days: null };
  }

  const diffDays = Math.round((examMs - todayMs) / MS_PER_DAY);

  if (diffDays === 0) {
    return { status: 'hoje', days: 0 };
  }

  if (diffDays > 0) {
    return { status: 'futura', days: diffDays };
  }

  return { status: 'passada', days: Math.abs(diffDays) };
}

export function formatCountdownMessage(result: CountdownResult): string {
  switch (result.status) {
    case 'a_definir':
      return 'Data da prova a definir';
    case 'hoje':
      return 'É hoje';
    case 'futura':
      return result.days === 1 ? 'Falta 1 dia' : `Faltam ${result.days} dias`;
    case 'passada':
      return 'A data já passou, atualize em Ajustes';
  }
}

export function formatIsoDatePtBr(isoDate: string): string {
  const match = ISO_DATE_PATTERN.exec(isoDate.trim());
  if (!match) {
    return isoDate;
  }
  return `${match[3]}/${match[2]}/${match[1]}`;
}
