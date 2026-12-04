export const MAX_IMPORT_LINES = 300;
export const MAX_TOPIC_TITLE_LENGTH = 200;

export interface InvalidTopicEntry {
  text: string;
  reason: string;
}

export interface ParsedTopicList {
  novos: string[];
  duplicados: string[];
  invalidos: InvalidTopicEntry[];
  limitExceeded: boolean;
}

const LEADING_BULLET_PATTERN = /^(?:[-•*▪◦–—]+)\s*/;
const LEADING_NUMBERING_PATTERN = /^\d+(?:\.\d+)*[.)]\s+/;
const LEADING_COMPACT_NUMBERING_PATTERN = /^\d+[.)](?=[^\d\s])/;

/**
 * Normaliza um título para comparação sem diferenciar maiúsculas, acentos ou espaços extras.
 */
export function normalizeTopicKey(title: string): string {
  return title
    .trim()
    .replace(/\s+/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Limpa uma linha colada: remove espaços extras, marcadores ("-", "•", etc.)
 * e numeração inicial ("1.", "1)", "1.2."), mantendo números que fazem parte do assunto.
 */
export function cleanTopicLine(rawLine: string): string {
  let current = rawLine.trim();

  // Remove prefixos encadeados como "- 1. Assunto" ou "• 2) Assunto"
  for (let i = 0; i < 4; i += 1) {
    const before = current;
    current = current.replace(LEADING_BULLET_PATTERN, '').trim();
    current = current.replace(LEADING_NUMBERING_PATTERN, '').trim();
    current = current.replace(LEADING_COMPACT_NUMBERING_PATTERN, '').trim();
    if (current === before) {
      break;
    }
  }

  return current.replace(/\s+/g, ' ').trim();
}

/**
 * Analisa um texto colado (um tópico por linha), separando novos, duplicados e inválidos.
 * Limites: 300 linhas não vazias por colagem e 200 caracteres por tópico.
 */
export function parseTopicList(
  text: string,
  existingTitles: readonly string[] = [],
): ParsedTopicList {
  const seenKeys = new Set<string>();
  for (const existing of existingTitles) {
    const key = normalizeTopicKey(existing);
    if (key) {
      seenKeys.add(key);
    }
  }

  const novos: string[] = [];
  const duplicados: string[] = [];
  const invalidos: InvalidTopicEntry[] = [];
  let limitExceeded = false;
  let processedLines = 0;

  const lines = text.split(/\r?\n/);

  for (const rawLine of lines) {
    const cleaned = cleanTopicLine(rawLine);
    if (!cleaned) {
      continue;
    }

    processedLines += 1;
    if (processedLines > MAX_IMPORT_LINES) {
      limitExceeded = true;
      invalidos.push({
        text: cleaned,
        reason: `Passa do limite de ${MAX_IMPORT_LINES} linhas por colagem.`,
      });
      continue;
    }

    if (cleaned.length > MAX_TOPIC_TITLE_LENGTH) {
      invalidos.push({
        text: cleaned,
        reason: `Passa do limite de ${MAX_TOPIC_TITLE_LENGTH} caracteres.`,
      });
      continue;
    }

    const key = normalizeTopicKey(cleaned);
    if (seenKeys.has(key)) {
      duplicados.push(cleaned);
      continue;
    }

    seenKeys.add(key);
    novos.push(cleaned);
  }

  return {
    novos,
    duplicados,
    invalidos,
    limitExceeded,
  };
}
