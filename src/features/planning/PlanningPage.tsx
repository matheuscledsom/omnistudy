import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

export function PlanningPage() {
  return (
    <div>
      <PageHeader title="Planejamento" />
      <EmptyState description="Nenhum item planejado ainda. Aqui você vai organizar o que estudar em cada dia da semana." />
    </div>
  );
}
