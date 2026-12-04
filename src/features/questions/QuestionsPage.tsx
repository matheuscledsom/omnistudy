import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

export function QuestionsPage() {
  return (
    <div>
      <PageHeader title="Questões" />
      <EmptyState description="Nenhum treino de questões registrado ainda. Seus acertos e indicadores por assunto aparecerão aqui." />
    </div>
  );
}
