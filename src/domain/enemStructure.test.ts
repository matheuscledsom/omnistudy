import { describe, expect, it } from 'vitest';
import {
  ENEM_AREAS,
  ENEM_AREA_KEYS,
  SUBJECT_TAG_PALETTE,
  colorForIndex,
  getAreaLabel,
} from './enemStructure';

describe('enemStructure', () => {
  it('define exatamente as 5 áreas do ENEM com suas disciplinas sugeridas', () => {
    expect(ENEM_AREAS).toHaveLength(5);
    expect(ENEM_AREAS.map((area) => area.key)).toEqual([...ENEM_AREA_KEYS]);

    const byKey = Object.fromEntries(
      ENEM_AREAS.map((area) => [area.key, area.suggestedSubjects]),
    );

    expect(byKey.linguagens).toEqual([
      'Português',
      'Literatura',
      'Língua estrangeira',
      'Artes',
      'Educação Física',
    ]);
    expect(byKey.humanas).toEqual([
      'História',
      'Geografia',
      'Filosofia',
      'Sociologia',
    ]);
    expect(byKey.natureza).toEqual(['Biologia', 'Física', 'Química']);
    expect(byKey.matematica).toEqual(['Matemática']);
    expect(byKey.redacao).toEqual(['Redação']);
  });

  it('devolve rótulos legíveis para cada área', () => {
    expect(getAreaLabel('linguagens')).toBe('Linguagens');
    expect(getAreaLabel('matematica')).toBe('Matemática');
    expect(getAreaLabel('redacao')).toBe('Redação');
  });

  it('retorna cores da paleta ciclicamente para qualquer índice', () => {
    expect(colorForIndex(0)).toBe(SUBJECT_TAG_PALETTE[0]);
    expect(colorForIndex(SUBJECT_TAG_PALETTE.length)).toBe(
      SUBJECT_TAG_PALETTE[0],
    );
    expect(colorForIndex(SUBJECT_TAG_PALETTE.length + 2)).toBe(
      SUBJECT_TAG_PALETTE[2],
    );
    expect(colorForIndex(-1)).toBe(
      SUBJECT_TAG_PALETTE[SUBJECT_TAG_PALETTE.length - 1],
    );
    expect(colorForIndex(Number.NaN)).toBe(SUBJECT_TAG_PALETTE[0]);
  });
});
