import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

export function HomePage() {
  return (
    <div>
      <PageHeader title="Início" />
      <EmptyState description="Ainda não há registros por aqui. Quando você cadastrar suas matérias e começar a estudar, seu resumo aparecerá nesta tela." />
    </div>
  );
}
