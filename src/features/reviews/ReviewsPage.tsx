import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

export function ReviewsPage() {
  return (
    <div>
      <PageHeader title="Revisões" />
      <EmptyState description="Nenhuma revisão agendada ainda. Suas revisões de 1, 7 e 30 dias aparecerão aqui conforme você avançar nos assuntos." />
    </div>
  );
}
