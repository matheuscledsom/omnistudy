import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

export function ErrorNotebookPage() {
  return (
    <div>
      <PageHeader title="Caderno de erros" />
      <EmptyState description="Nenhuma anotação registrada ainda. Aqui ficarão os erros que você quiser revisar para não repetir na prova." />
    </div>
  );
}
