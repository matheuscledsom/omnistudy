import { describe, expect, it } from 'vitest';
import {
  MAX_PDF_SIZE_BYTES,
  buildStoragePath,
  filterLibraryFiles,
  formatFileSize,
  suggestTitleFromFileName,
  validatePdfFile,
  type LibraryFilterableFile,
} from './libraryValidation';

describe('libraryValidation', () => {
  it('aceita apenas arquivos PDF válidos até 50 MB e rejeita outros formatos ou tamanhos', () => {
    expect(
      validatePdfFile({
        name: 'Prova ENEM 2024.pdf',
        type: 'application/pdf',
        sizeBytes: 2 * 1024 * 1024,
      }),
    ).toEqual({ valid: true, error: null });

    // Aceita quando o navegador não informa MIME type mas a extensão é .pdf
    expect(
      validatePdfFile({
        name: 'Resumo.PDF',
        type: '',
        sizeBytes: 1024,
      }),
    ).toEqual({ valid: true, error: null });

    expect(
      validatePdfFile({
        name: 'imagem.png',
        type: 'image/png',
        sizeBytes: 1024,
      }).valid,
    ).toBe(false);

    expect(
      validatePdfFile({
        name: 'arquivo-vazio.pdf',
        type: 'application/pdf',
        sizeBytes: 0,
      }).valid,
    ).toBe(false);

    const overLimit = validatePdfFile({
      name: 'gigante.pdf',
      type: 'application/pdf',
      sizeBytes: MAX_PDF_SIZE_BYTES + 1,
    });
    expect(overLimit.valid).toBe(false);
    expect(overLimit.error).toContain('50 MB');
  });

  it('gera caminho seguro no Storage removendo acentos, espaços e caracteres especiais', () => {
    expect(
      buildStoragePath(
        'user-123',
        'Revisão de Funções (ENEM 2024)!!.pdf',
        1700000000000,
      ),
    ).toBe('user-123/1700000000000-revisao-de-funcoes-enem-2024.pdf');

    expect(buildStoragePath('user-123', '---.pdf', 12345)).toBe(
      'user-123/12345-documento.pdf',
    );
  });

  it('sugere título limpo a partir do nome do arquivo e formata tamanho em KB ou MB', () => {
    expect(suggestTitleFromFileName('Prova_ENEM_2024_Dia_1.pdf')).toBe(
      'Prova ENEM 2024 Dia 1',
    );
    expect(formatFileSize(500)).toBe('1 KB');
    expect(formatFileSize(256 * 1024)).toBe('256 KB');
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2,5 MB');
  });

  it('filtra arquivos por título, categoria e disciplina ignorando maiúsculas e acentos', () => {
    const files: LibraryFilterableFile[] = [
      {
        title: 'Revisão de Funções',
        category: 'resumo',
        subject_id: 'sub-mat',
      },
      {
        title: 'Prova Azul ENEM 2024',
        category: 'prova',
        subject_id: null,
      },
      {
        title: 'Edital Oficial ENEM',
        category: 'edital',
        subject_id: null,
      },
    ];

    expect(
      filterLibraryFiles(files, {
        query: 'funcoes',
        category: 'all',
        subjectId: 'all',
      }),
    ).toHaveLength(1);

    expect(
      filterLibraryFiles(files, {
        query: '',
        category: 'prova',
        subjectId: 'all',
      }),
    ).toHaveLength(1);

    expect(
      filterLibraryFiles(files, {
        query: '',
        category: 'all',
        subjectId: 'sub-mat',
      }),
    ).toHaveLength(1);
  });
});
