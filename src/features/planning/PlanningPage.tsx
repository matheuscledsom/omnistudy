import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  generateWeeklyPlan,
  type PlanBlock,
  type PlanBlockKind,
} from '../../domain/planner';
import {
  addDays,
  formatWeekRange,
  getMondayOfWeek,
} from '../../domain/weekDates';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GroupedCard, GroupedRow } from '../../components/ui/GroupedCard';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { TextButton } from '../../components/ui/TextButton';
import { useAllTopics, useSubjects } from '../content/useContent';
import { useMyExam } from '../exam/useExam';

type WeekSelection = 'current' | 'next';

const PREVIEW_SUBTITLE =
  'Pré-visualização — o salvamento e o kanban entram no Dia 4';

function formatHoursPtBr(hours: number): string {
  const formatted = String(hours).replace('.', ',');
  return hours === 1 ? `${formatted} hora` : `${formatted} horas`;
}

function formatDayTotalMinutes(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) {
    return `${minutes} min`;
  }
  if (minutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h${String(minutes).padStart(2, '0')}`;
}

function getBlockKindTag(kind: PlanBlockKind): string | null {
  if (kind === 'reforco') {
    return 'Reforço';
  }
  return null;
}

function PlanBlockRow({
  block,
  isLast,
}: {
  block: PlanBlock;
  isLast: boolean;
}) {
  const kindTag = getBlockKindTag(block.kind);

  return (
    <div>
      <div className="flex min-h-[48px] items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-start gap-3">
          {block.subjectColor ? (
            <span
              aria-hidden="true"
              className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: block.subjectColor }}
            />
          ) : (
            <span
              aria-hidden="true"
              className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border border-accent"
            />
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[16px] font-normal leading-snug text-ink">
                {block.subjectName}
              </p>
              {kindTag ? (
                <span className="text-[12px] font-normal text-secondary">
                  {kindTag}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-[14px] font-normal leading-snug text-secondary">
              {block.topicLabel}
            </p>
          </div>
        </div>

        <span className="shrink-0 text-[14px] font-normal tabular-nums text-secondary">
          {block.minutes} min
        </span>
      </div>

      {!isLast ? (
        <div aria-hidden="true" className="ml-10 h-[0.5px] bg-hairline" />
      ) : null}
    </div>
  );
}

export function PlanningPage() {
  const examQuery = useMyExam();
  const exam = examQuery.data ?? null;
  const subjectsQuery = useSubjects(exam?.id);
  const topicsQuery = useAllTopics();

  const [weekSelection, setWeekSelection] = useState<WeekSelection>('current');
  const [previewGenerated, setPreviewGenerated] = useState(false);

  const currentWeekStart = useMemo(() => getMondayOfWeek(new Date()), []);
  const nextWeekStart = useMemo(
    () => addDays(currentWeekStart, 7),
    [currentWeekStart],
  );
  const selectedWeekStart =
    weekSelection === 'current' ? currentWeekStart : nextWeekStart;

  const subjects = subjectsQuery.data ?? [];
  const topics = topicsQuery.data ?? [];
  const dailyHours = exam?.daily_hours ?? 0;

  const plan = useMemo(() => {
    if (!previewGenerated || subjects.length === 0 || dailyHours <= 0) {
      return null;
    }

    return generateWeeklyPlan({
      weekStart: selectedWeekStart,
      dailyHours,
      areaWeights: exam?.area_weights ?? null,
      subjects,
      topics,
    });
  }, [
    previewGenerated,
    selectedWeekStart,
    dailyHours,
    exam?.area_weights,
    subjects,
    topics,
  ]);

  if (
    examQuery.isLoading ||
    subjectsQuery.isLoading ||
    topicsQuery.isLoading
  ) {
    return (
      <div>
        <PageHeader title="Planejamento" subtitle={PREVIEW_SUBTITLE} />
        <LoadingState message="Carregando prova, disciplinas e tópicos..." />
      </div>
    );
  }

  const loadError = examQuery.error ?? subjectsQuery.error ?? topicsQuery.error;
  if (loadError) {
    return (
      <div>
        <PageHeader title="Planejamento" subtitle={PREVIEW_SUBTITLE} />
        <ErrorState
          message={loadError.message}
          onRetry={() => {
            void examQuery.refetch();
            void subjectsQuery.refetch();
            void topicsQuery.refetch();
          }}
        />
      </div>
    );
  }

  if (subjects.length === 0) {
    return (
      <div>
        <PageHeader title="Planejamento" subtitle={PREVIEW_SUBTITLE} />
        <EmptyState
          heading="Ainda sem disciplinas"
          description="Cadastre suas disciplinas em Conteúdo para gerar a pré-visualização do seu planejamento semanal."
        />
        <div className="mt-4 text-center">
          <Link
            to="/conteudo"
            className="text-[15px] font-medium text-accent transition-opacity hover:opacity-75"
          >
            Ir para Conteúdo
          </Link>
        </div>
      </div>
    );
  }

  if (dailyHours <= 0) {
    return (
      <div>
        <PageHeader title="Planejamento" subtitle={PREVIEW_SUBTITLE} />
        <EmptyState
          heading="Falta definir as horas por dia"
          description="Informe quantas horas você pretende estudar por dia em Ajustes para montar os blocos da semana."
        />
        <div className="mt-4 text-center">
          <Link
            to="/ajustes"
            className="text-[15px] font-medium text-accent transition-opacity hover:opacity-75"
          >
            Abrir Ajustes
          </Link>
        </div>
      </div>
    );
  }

  const hasWeights =
    exam?.area_weights != null &&
    Object.values(exam.area_weights).some(
      (value) => typeof value === 'number' && Number.isFinite(value) && value > 0,
    );

  return (
    <div>
      <PageHeader title="Planejamento" subtitle={PREVIEW_SUBTITLE} />

      <div
        role="tablist"
        aria-label="Escolha da semana"
        className="mb-6 grid grid-cols-2 rounded-group border-[0.5px] border-accent bg-surface p-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={weekSelection === 'current'}
          onClick={() => setWeekSelection('current')}
          className={`min-h-[36px] rounded-[8px] px-2 text-[14px] font-normal transition-colors ${
            weekSelection === 'current'
              ? 'bg-accent text-white'
              : 'text-accent hover:opacity-80'
          }`}
        >
          Semana atual
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={weekSelection === 'next'}
          onClick={() => setWeekSelection('next')}
          className={`min-h-[36px] rounded-[8px] px-2 text-[14px] font-normal transition-colors ${
            weekSelection === 'next'
              ? 'bg-accent text-white'
              : 'text-accent hover:opacity-80'
          }`}
        >
          Próxima semana
        </button>
      </div>

      <GroupedCard title="Parâmetros reais">
        <GroupedRow showDivider>
          <span className="text-[15px] font-normal text-ink">Período</span>
          <span className="text-[15px] font-normal text-secondary">
            {formatWeekRange(selectedWeekStart)}
          </span>
        </GroupedRow>
        <GroupedRow showDivider>
          <span className="text-[15px] font-normal text-ink">Meta diária</span>
          <span className="text-[15px] font-normal text-secondary">
            {formatHoursPtBr(dailyHours)}
          </span>
        </GroupedRow>
        <GroupedRow>
          <span className="text-[15px] font-normal text-ink">Prioridade</span>
          <span className="text-right text-[14px] font-normal text-secondary">
            {hasWeights
              ? 'Pesos de área + tópicos pendentes'
              : 'Peso igual entre áreas + tópicos pendentes'}
          </span>
        </GroupedRow>
      </GroupedCard>

      <div className="mb-8 overflow-hidden rounded-group bg-surface">
        <TextButton
          onClick={() => setPreviewGenerated(true)}
          className="min-h-[48px] w-full font-medium"
        >
          Gerar pré-visualização
        </TextButton>
      </div>

      {!plan ? (
        <EmptyState
          heading="Pré-visualização ainda não gerada"
          description="Escolha a semana acima e toque em Gerar pré-visualização para ver os blocos de segunda a domingo."
        />
      ) : (
        <div aria-label="Pré-visualização da semana">
          {plan.days.map((day) => (
            <GroupedCard
              key={day.date}
              title={`${day.label} · ${formatDayTotalMinutes(day.totalMinutes)}`}
            >
              {day.blocks.map((block, index) => (
                <PlanBlockRow
                  key={block.id}
                  block={block}
                  isLast={index === day.blocks.length - 1}
                />
              ))}
            </GroupedCard>
          ))}
        </div>
      )}
    </div>
  );
}
