import { describe, expect, it } from 'vitest';
import {
  MAX_IMPORT_LINES,
  MAX_TOPIC_TITLE_LENGTH,
  cleanTopicLine,
  normalizeTopicKey,
  parseTopicList,
} from './topicList';

describe('topicList', () => {
  it('limpa numeração, marcadores e espaços extras sem estragar títulos com números', () => {
    expect(cleanTopicLine('  1. Funções do 1º grau  ')).toBe(
      'Funções do 1º grau',
    );
    expect(cleanTopicLine('12) Porcentagem')).toBe('Porcentagem');
    expect(cleanTopicLine('1.2.   Equações   lineares')).toBe(
      'Equações lineares',
    );
    expect(cleanTopicLine('- Regra de três')).toBe('Regra de três');
    expect(cleanTopicLine('• Logaritmos')).toBe('Logaritmos');
    expect(cleanTopicLine('- 3. Análise combinatória')).toBe(
      'Análise combinatória',
    );
    expect(cleanTopicLine('2ª Guerra Mundial')).toBe('2ª Guerra Mundial');
    expect(cleanTopicLine('1964 - Regime Militar')).toBe(
      '1964 - Regime Militar',
    );
    expect(cleanTopicLine('  -  ')).toBe('');
  });

  it('normaliza ignorando maiúsculas e acentos', () => {
    expect(normalizeTopicKey('Funções do 1º Grau')).toBe(
      normalizeTopicKey('funcoes   do 1º grau'),
    );
  });

  it('separa novos e duplicados (existentes e repetidos na mesma colagem) mantendo a ordem', () => {
    const pasted = [
      '',
      '1. Funções',
      '2. Porcentagem',
      '- FUNÇÕES',
      '• Estatística',
      '3) Regra de três',
      '   ',
      '- regra de tres',
    ].join('\n');

    const result = parseTopicList(pasted, ['porcentagem']);

    expect(result).toEqual({
      novos: ['Funções', 'Estatística', 'Regra de três'],
      duplicados: ['Porcentagem', 'FUNÇÕES', 'regra de tres'],
      invalidos: [],
      limitExceeded: false,
    });
  });

  it('marca como inválido tópico acima de 200 caracteres', () => {
    const tooLong = 'a'.repeat(MAX_TOPIC_TITLE_LENGTH + 1);
    const exactMax = 'b'.repeat(MAX_TOPIC_TITLE_LENGTH);

    const result = parseTopicList(`${exactMax}\n${tooLong}`, []);

    expect(result.novos).toEqual([exactMax]);
    expect(result.invalidos).toHaveLength(1);
    expect(result.invalidos[0]?.reason).toContain('200 caracteres');
  });

  it('respeita o limite de 300 linhas não vazias por colagem', () => {
    const lines = Array.from(
      { length: MAX_IMPORT_LINES + 2 },
      (_, index) => `Tópico ${index + 1}`,
    ).join('\n');

    const result = parseTopicList(lines, []);

    expect(result.novos).toHaveLength(MAX_IMPORT_LINES);
    expect(result.invalidos).toHaveLength(2);
    expect(result.limitExceeded).toBe(true);
    expect(result.invalidos[0]?.reason).toContain('300 linhas');
  });
});
