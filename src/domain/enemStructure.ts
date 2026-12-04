export const ENEM_AREA_KEYS = [
  'linguagens',
  'humanas',
  'natureza',
  'matematica',
  'redacao',
] as const;

export type EnemAreaKey = (typeof ENEM_AREA_KEYS)[number];

export interface EnemAreaDefinition {
  key: EnemAreaKey;
  label: string;
  suggestedSubjects: readonly string[];
}

export const ENEM_AREAS: readonly EnemAreaDefinition[] = [
  {
    key: 'linguagens',
    label: 'Linguagens',
    suggestedSubjects: [
      'Português',
      'Literatura',
      'Língua estrangeira',
      'Artes',
      'Educação Física',
    ],
  },
  {
    key: 'humanas',
    label: 'Humanas',
    suggestedSubjects: ['História', 'Geografia', 'Filosofia', 'Sociologia'],
  },
  {
    key: 'natureza',
    label: 'Natureza',
    suggestedSubjects: ['Biologia', 'Física', 'Química'],
  },
  {
    key: 'matematica',
    label: 'Matemática',
    suggestedSubjects: ['Matemática'],
  },
  {
    key: 'redacao',
    label: 'Redação',
    suggestedSubjects: ['Redação'],
  },
] as const;

/**
 * Paleta de cores do sistema iOS para tags pequenas de disciplinas.
 */
export const SUBJECT_TAG_PALETTE = [
  '#007AFF', // Azul
  '#34C759', // Verde
  '#FF9500', // Laranja
  '#AF52DE', // Roxo
  '#FF2D55', // Rosa
  '#5AC8FA', // Azul claro
  '#5856D6', // Índigo
  '#FF3B30', // Vermelho
  '#30B0C7', // Ciano
  '#FFCC00', // Amarelo
  '#00C7BE', // Menta
  '#A2845E', // Castanho
] as const;

export function colorForIndex(index: number): string {
  const size = SUBJECT_TAG_PALETTE.length;
  const safeIndex = Number.isFinite(index) ? Math.trunc(index) : 0;
  const normalized = ((safeIndex % size) + size) % size;
  return SUBJECT_TAG_PALETTE[normalized] ?? SUBJECT_TAG_PALETTE[0];
}

export function getAreaLabel(area: EnemAreaKey): string {
  const found = ENEM_AREAS.find((item) => item.key === area);
  return found ? found.label : area;
}
