import { describe, expect, it } from 'vitest';
import { translateDbError } from './dbErrors';

describe('dbErrors', () => {
  it('traduz erros de duplicidade com mensagens específicas e genérica', () => {
    expect(
      translateDbError({
        code: '23505',
        message: 'duplicate key value violates unique constraint "uq_subjects_exam_lower_name"',
      }),
    ).toContain('Já existe uma disciplina');

    expect(
      translateDbError({
        code: '23505',
        message: 'duplicate key value violates unique constraint "uq_topics_subject_lower_title"',
      }),
    ).toContain('Já existe um tópico');

    expect(
      translateDbError({ code: '23505', message: 'duplicate key value' }),
    ).toContain('já existe');
  });

  it('traduz erro de permissão / RLS', () => {
    expect(
      translateDbError({
        code: '42501',
        message: 'new row violates row-level security policy',
      }),
    ).toContain('permissão');
  });

  it('traduz erro de conexão', () => {
    expect(translateDbError(new TypeError('Failed to fetch'))).toContain(
      'Sem conexão',
    );
  });

  it('devolve mensagem segura para erro desconhecido', () => {
    expect(translateDbError({ code: 'XX000', message: 'unexpected boom' })).toBe(
      'Não foi possível concluir a operação agora. Tente novamente em instantes.',
    );
  });
});
