export interface DbErrorLike {
  code?: string | null;
  message?: string | null;
  details?: string | null;
}

function extractErrorInfo(error: unknown): { code: string; text: string } {
  if (!error) {
    return { code: '', text: '' };
  }

  if (typeof error === 'string') {
    return { code: '', text: error.toLowerCase() };
  }

  if (error instanceof Error) {
    return { code: '', text: error.message.toLowerCase() };
  }

  if (typeof error === 'object') {
    const candidate = error as DbErrorLike;
    const code = typeof candidate.code === 'string' ? candidate.code : '';
    const message =
      typeof candidate.message === 'string' ? candidate.message : '';
    const details =
      typeof candidate.details === 'string' ? candidate.details : '';
    return {
      code,
      text: `${message} ${details}`.toLowerCase(),
    };
  }

  return { code: '', text: '' };
}

/**
 * Traduz erros do Postgres / Supabase para português simples e claro.
 */
export function translateDbError(error: unknown): string {
  const { code, text } = extractErrorInfo(error);

  if (
    code === '23505' ||
    text.includes('duplicate key') ||
    text.includes('unique constraint')
  ) {
    if (text.includes('uq_subjects_exam_lower_name')) {
      return 'Já existe uma disciplina com esse nome.';
    }
    if (text.includes('uq_topics_subject_lower_title')) {
      return 'Já existe um tópico com esse nome nesta disciplina.';
    }
    if (text.includes('uq_exams_user_id')) {
      return 'Sua prova já está cadastrada.';
    }
    return 'Esse item já existe. Escolha outro nome.';
  }

  if (
    code === '42501' ||
    text.includes('row-level security') ||
    text.includes('permission denied') ||
    text.includes('jwt expired') ||
    text.includes('not authenticated')
  ) {
    return 'Você não tem permissão para fazer essa ação. Tente sair e entrar novamente.';
  }

  if (code === '23514' || text.includes('check constraint')) {
    return 'Algum valor informado está fora do permitido. Confira os campos e tente novamente.';
  }

  if (
    text.includes('failed to fetch') ||
    text.includes('networkerror') ||
    text.includes('network request failed') ||
    text.includes('load failed') ||
    text.includes('fetch failed')
  ) {
    return 'Sem conexão com o servidor. Confira sua internet e tente novamente.';
  }

  return 'Não foi possível concluir a operação agora. Tente novamente em instantes.';
}
