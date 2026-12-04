import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

export function LibraryPage() {
  return (
    <div>
      <PageHeader title="Biblioteca" />
      <EmptyState description="Nenhuma matéria ou assunto cadastrado ainda. Sua lista de conteúdos do ENEM 2027 aparecerá aqui." />
    </div>
  );
}
