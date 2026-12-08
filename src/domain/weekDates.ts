export interface WeekDayInfo {
  dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  date: string;
  weekdayName: string;
  label: string;
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const WEEKDAY_NAMES_PT: readonly string[] = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
] as const;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

/**
 * Interpreta uma data AAAA-MM-DD no fuso local (meio-dia local para evitar
 * deslocamentos em mudanças de horário de verão).
 */
function parseLocalIsoDate(dateStr: string): Date {
  const trimmed = dateStr.trim();
  const match = ISO_DATE_PATTERN.exec(trimmed);
  if (!match) {
    throw new RangeError(`Data inválida (esperado AAAA-MM-DD): "${dateStr}"`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day, 12, 0, 0, 0);

  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    throw new RangeError(`Data inexistente no calendário: "${dateStr}"`);
  }

  return parsed;
}

function toLocalNoonDate(input: Date | string): Date {
  if (typeof input === 'string') {
    return parseLocalIsoDate(input);
  }

  if (Number.isNaN(input.getTime())) {
    throw new RangeError('Data inválida.');
  }

  return new Date(
    input.getFullYear(),
    input.getMonth(),
    input.getDate(),
    12,
    0,
    0,
    0,
  );
}

/**
 * Retorna a segunda-feira (AAAA-MM-DD, fuso local) da semana que contém `date`.
 */
export function getMondayOfWeek(date: Date | string = new Date()): string {
  const base = toLocalNoonDate(date);
  const jsDay = base.getDay(); // 0 = domingo, 1 = segunda, ..., 6 = sábado
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + diffToMonday,
    12,
    0,
    0,
    0,
  );
  return formatLocalDate(monday);
}

/**
 * Soma (ou subtrai) dias corridos a partir de uma data AAAA-MM-DD no fuso local.
 */
export function addDays(dateStr: string, days: number): string {
  const base = parseLocalIsoDate(dateStr);
  const shifted = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + Math.trunc(days),
    12,
    0,
    0,
    0,
  );
  return formatLocalDate(shifted);
}

/**
 * Formata uma data AAAA-MM-DD no fuso local como "Segunda, 07/12".
 */
export function formatDayLabel(dateStr: string): string {
  const date = parseLocalIsoDate(dateStr);
  const weekdayName = WEEKDAY_NAMES_PT[date.getDay()] ?? '';
  const day = pad2(date.getDate());
  const month = pad2(date.getMonth() + 1);
  return `${weekdayName}, ${day}/${month}`;
}

/**
 * Retorna os 7 dias da semana (segunda = 1 até domingo = 7) a partir de `weekStart`.
 */
export function getWeekDays(weekStart: string): WeekDayInfo[] {
  const mondayStr = getMondayOfWeek(weekStart);
  const monday = parseLocalIsoDate(mondayStr);
  const days: WeekDayInfo[] = [];

  for (let offset = 0; offset < 7; offset += 1) {
    const current = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + offset,
      12,
      0,
      0,
      0,
    );
    const iso = formatLocalDate(current);
    const weekdayName = WEEKDAY_NAMES_PT[current.getDay()] ?? '';
    const dayOfWeek = (offset + 1) as WeekDayInfo['dayOfWeek'];

    days.push({
      dayOfWeek,
      date: iso,
      weekdayName,
      label: formatDayLabel(iso),
    });
  }

  return days;
}

/**
 * Formata o intervalo da semana como "07/12 a 13/12".
 */
export function formatWeekRange(weekStart: string): string {
  const days = getWeekDays(weekStart);
  const first = days[0];
  const last = days[6];
  if (!first || !last) {
    return weekStart;
  }

  const formatShort = (iso: string) => {
    const [, month, day] = iso.split('-');
    return `${day}/${month}`;
  };

  return `${formatShort(first.date)} a ${formatShort(last.date)}`;
}

/**
 * Formata o cabeçalho da semana como "Semana de 07/12".
 */
export function formatWeekOfLabel(weekStart: string): string {
  const monday = getMondayOfWeek(weekStart);
  const [, month, day] = monday.split('-');
  return `Semana de ${day}/${month}`;
}

/**
 * Devolve a data atual no formato AAAA-MM-DD no fuso local.
 */
export function getTodayLocalIso(now: Date = new Date()): string {
  return formatLocalDate(now);
}


