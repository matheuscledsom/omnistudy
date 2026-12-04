import { useState, type FormEvent } from 'react';
import {
  ENEM_AREAS,
  colorForIndex,
  type EnemAreaKey,
} from '../../domain/enemStructure';
import { normalizeTopicKey } from '../../domain/topicList';
import { GroupedCard, GroupedRow } from '../../components/ui/GroupedCard';
import { IconCheck } from '../../components/ui/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { TextButton } from '../../components/ui/TextButton';
import { useAuth } from '../auth/AuthProvider';
import { useCreateSubjectsBatch } from '../content/useContent';
import type { ExamRecord } from '../exam/api';
import {
  ExamBasicFields,
  ExamOptionalFields,
  createInitialExamFormState,
  validateExamForm,
  type ExamFormState,
} from '../exam/ExamFormFields';
import { useSaveExam } from '../exam/useExam';

interface OnboardingFlowProps {
  exam: ExamRecord | null;
}

interface SubjectOption {
  name: string;
  area: EnemAreaKey;
  custom?: boolean;
}

function createInitialSubjectCatalog(): SubjectOption[] {
  const list: SubjectOption[] = [];
  for (const area of ENEM_AREAS) {
    for (const name of area.suggestedSubjects) {
      list.push({ name, area: area.key });
    }
  }
  return list;
}

export function OnboardingFlow({ exam }: OnboardingFlowProps) {
  const { signOut } = useAuth();
  const saveExamMutation = useSaveExam();
  const [savedExam, setSavedExam] = useState<ExamRecord | null>(exam);
  const activeExam = savedExam ?? exam;
  const createSubjectsMutation = useCreateSubjectsBatch(activeExam?.id);

  // Retomável: sem prova -> passo 1; com prova e sem disciplinas -> passo 3.
  const [step, setStep] = useState<1 | 2 | 3>(() => (exam ? 3 : 1));
  const [formState, setFormState] = useState<ExamFormState>(() =>
    createInitialExamFormState(exam),
  );
  const [stepError, setStepError] = useState<string | null>(null);
  const [lastStep2Skipped, setLastStep2Skipped] = useState(false);

  // Passo 3: todas as disciplinas começam desmarcadas
  const [catalog, setCatalog] = useState<SubjectOption[]>(
    createInitialSubjectCatalog,
  );
  const [selectedOrder, setSelectedOrder] = useState<string[]>([]);
  const [customArea, setCustomArea] = useState<EnemAreaKey>('linguagens');
  const [customName, setCustomName] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);

  function handleStep1Continue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStepError(null);

    const check = validateExamForm(formState, { ignoreOptional: true });
    if (check.error) {
      setStepError(check.error);
      return;
    }

    setStep(2);
  }

  async function persistExamAndAdvance(skipOptional: boolean) {
    setStepError(null);
    setLastStep2Skipped(skipOptional);

    const check = validateExamForm(formState, { ignoreOptional: skipOptional });
    if (!check.data) {
      setStepError(check.error);
      return;
    }

    try {
      const result = await saveExamMutation.mutateAsync({
        input: check.data,
        existingExamId: activeExam?.id,
      });
      setSavedExam(result);
      setStep(3);
    } catch (error) {
      setStepError(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar sua prova. Tente novamente.',
      );
    }
  }

  function toggleSubject(name: string) {
    setStepError(null);
    setSelectedOrder((prev) => {
      if (prev.includes(name)) {
        return prev.filter((item) => item !== name);
      }
      return [...prev, name];
    });
  }

  function handleAddCustomSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCustomError(null);
    const trimmed = customName.trim();

    if (!trimmed) {
      setCustomError('Digite o nome da disciplina.');
      return;
    }

    if (trimmed.length > 80) {
      setCustomError('O nome da disciplina pode ter no máximo 80 caracteres.');
      return;
    }

    const normalized = normalizeTopicKey(trimmed);
    const exists = catalog.some(
      (item) => normalizeTopicKey(item.name) === normalized,
    );
    if (exists) {
      setCustomError('Essa disciplina já está na lista.');
      return;
    }

    setCatalog((prev) => [
      ...prev,
      { name: trimmed, area: customArea, custom: true },
    ]);
    setSelectedOrder((prev) => [...prev, trimmed]);
    setCustomName('');
  }

  async function handleFinishSubjects() {
    setStepError(null);

    if (selectedOrder.length === 0) {
      setStepError('Marque pelo menos uma disciplina para começar.');
      return;
    }

    const payload = selectedOrder
      .map((name, index) => {
        const found = catalog.find((item) => item.name === name);
        if (!found) {
          return null;
        }
        return {
          name: found.name,
          area: found.area,
          color: colorForIndex(index),
          position: index,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    try {
      await createSubjectsMutation.mutateAsync(payload);
    } catch (error) {
      setStepError(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar suas disciplinas. Tente novamente.',
      );
    }
  }

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="ios-bar sticky top-0 z-20 border-b-[0.5px] border-hairline">
        <div className="mx-auto flex h-12 max-w-2xl items-center justify-between px-4">
          <span className="text-[16px] font-medium tracking-tight text-ink">
            OmniStudy
          </span>
          <span className="text-[13px] font-normal text-secondary">
            Passo {step} de 3
          </span>
          <TextButton
            variant="secondary"
            className="text-[14px]"
            onClick={() => void signOut()}
          >
            Sair
          </TextButton>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 py-8">
        {step === 1 ? (
          <form onSubmit={handleStep1Continue} noValidate>
            <PageHeader
              title="Sua prova"
              subtitle="Comece definindo sua meta e quantas horas por dia pretende estudar."
            />

            <ExamBasicFields state={formState} onChange={setFormState} />

            {stepError ? (
              <p
                role="alert"
                className="mb-4 px-1 text-[14px] font-normal text-signal-red"
              >
                {stepError}
              </p>
            ) : null}

            <div className="overflow-hidden rounded-group bg-surface">
              <TextButton
                type="submit"
                className="min-h-[48px] w-full font-medium"
              >
                Continuar
              </TextButton>
            </div>
          </form>
        ) : null}

        {step === 2 ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void persistExamAndAdvance(false);
            }}
            noValidate
          >
            <PageHeader
              title="Curso e pesos"
              subtitle="Tudo aqui é opcional. Preencha só o que quiser ou toque em Pular."
            />

            <ExamOptionalFields
              state={formState}
              onChange={setFormState}
              disabled={saveExamMutation.isPending}
            />

            {stepError ? (
              <div
                role="alert"
                className="mb-4 rounded-group bg-surface px-4 py-3"
              >
                <p className="text-[14px] font-normal text-signal-red">
                  {stepError}
                </p>
                {saveExamMutation.isError ? (
                  <div className="mt-2">
                    <TextButton
                      className="text-[14px] font-medium"
                      disabled={saveExamMutation.isPending}
                      onClick={() => void persistExamAndAdvance(lastStep2Skipped)}
                    >
                      Tentar de novo
                    </TextButton>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="overflow-hidden rounded-group bg-surface">
              <TextButton
                type="submit"
                disabled={saveExamMutation.isPending}
                className="min-h-[48px] w-full font-medium"
              >
                {saveExamMutation.isPending
                  ? 'Salvando...'
                  : 'Salvar e continuar'}
              </TextButton>
            </div>

            <div className="mt-4 flex items-center justify-between px-2">
              <TextButton
                variant="secondary"
                disabled={saveExamMutation.isPending}
                onClick={() => {
                  setStepError(null);
                  setStep(1);
                }}
              >
                Voltar
              </TextButton>

              <TextButton
                variant="accent"
                disabled={saveExamMutation.isPending}
                onClick={() => void persistExamAndAdvance(true)}
              >
                Pular
              </TextButton>
            </div>
          </form>
        ) : null}

        {step === 3 ? (
          <div>
            <PageHeader
              title="Suas disciplinas"
              subtitle="Marque apenas as disciplinas que você quer acompanhar. Todas começam desmarcadas."
            />

            {ENEM_AREAS.map((area) => {
              const areaSubjects = catalog.filter(
                (item) => item.area === area.key,
              );

              return (
                <GroupedCard key={area.key} title={area.label}>
                  {areaSubjects.map((subject, index) => {
                    const selectedIndex = selectedOrder.indexOf(subject.name);
                    const isSelected = selectedIndex !== -1;
                    const isLast = index === areaSubjects.length - 1;

                    return (
                      <div key={subject.name}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isSelected}
                          disabled={createSubjectsMutation.isPending}
                          onClick={() => toggleSubject(subject.name)}
                          className="flex min-h-[48px] w-full items-center justify-between px-4 py-2.5 text-left transition-colors active:bg-pressed disabled:opacity-50"
                        >
                          <span className="flex items-center gap-3">
                            <span
                              aria-hidden="true"
                              className="h-2.5 w-2.5 shrink-0 rounded-full border-[0.5px] border-hairline"
                              style={{
                                backgroundColor: isSelected
                                  ? colorForIndex(selectedIndex)
                                  : 'transparent',
                              }}
                            />
                            <span className="text-[16px] font-normal text-ink">
                              {subject.name}
                            </span>
                          </span>

                          <span className="flex h-5 w-5 items-center justify-center text-accent">
                            {isSelected ? (
                              <IconCheck className="h-5 w-5" />
                            ) : null}
                          </span>
                        </button>

                        {!isLast ? (
                          <div
                            aria-hidden="true"
                            className="ml-10 h-[0.5px] bg-hairline"
                          />
                        ) : null}
                      </div>
                    );
                  })}
                </GroupedCard>
              );
            })}

            <form onSubmit={handleAddCustomSubject} noValidate>
              <GroupedCard
                title="Adicionar outra disciplina"
                footer="A disciplina adicionada já entra marcada na área escolhida."
              >
                <GroupedRow showDivider>
                  <label
                    htmlFor="custom-subject-area"
                    className="w-24 shrink-0 text-[15px] font-normal text-ink"
                  >
                    Área
                  </label>
                  <select
                    id="custom-subject-area"
                    value={customArea}
                    onChange={(event) =>
                      setCustomArea(event.target.value as EnemAreaKey)
                    }
                    disabled={createSubjectsMutation.isPending}
                    className="w-full bg-transparent text-right text-[15px] font-normal text-ink focus:outline-none"
                  >
                    {ENEM_AREAS.map((area) => (
                      <option
                        key={area.key}
                        value={area.key}
                        className="bg-surface text-ink"
                      >
                        {area.label}
                      </option>
                    ))}
                  </select>
                </GroupedRow>

                <GroupedRow>
                  <label
                    htmlFor="custom-subject-name"
                    className="w-24 shrink-0 text-[15px] font-normal text-ink"
                  >
                    Nome
                  </label>
                  <input
                    id="custom-subject-name"
                    type="text"
                    value={customName}
                    onChange={(event) => setCustomName(event.target.value)}
                    placeholder="Ex.: Atualidades"
                    disabled={createSubjectsMutation.isPending}
                    className="w-full bg-transparent text-[15px] font-normal text-ink placeholder:text-secondary focus:outline-none"
                  />
                  <TextButton
                    type="submit"
                    disabled={createSubjectsMutation.isPending}
                    className="ml-3 shrink-0 text-[15px] font-medium"
                  >
                    Adicionar
                  </TextButton>
                </GroupedRow>
              </GroupedCard>

              {customError ? (
                <p
                  role="alert"
                  className="-mt-4 mb-5 px-4 text-[14px] font-normal text-signal-red"
                >
                  {customError}
                </p>
              ) : null}
            </form>

            {stepError ? (
              <div
                role="alert"
                className="mb-4 rounded-group bg-surface px-4 py-3"
              >
                <p className="text-[14px] font-normal text-signal-red">
                  {stepError}
                </p>
                {createSubjectsMutation.isError ? (
                  <div className="mt-2">
                    <TextButton
                      className="text-[14px] font-medium"
                      disabled={createSubjectsMutation.isPending}
                      onClick={() => void handleFinishSubjects()}
                    >
                      Tentar de novo
                    </TextButton>
                  </div>
                ) : null}
              </div>
            ) : null}

            <p className="mb-3 px-1 text-[14px] font-normal text-secondary">
              {selectedOrder.length === 0
                ? 'Nenhuma disciplina marcada ainda.'
                : selectedOrder.length === 1
                  ? '1 disciplina marcada.'
                  : `${selectedOrder.length} disciplinas marcadas.`}
            </p>

            <div className="overflow-hidden rounded-group bg-surface">
              <TextButton
                disabled={createSubjectsMutation.isPending}
                onClick={() => void handleFinishSubjects()}
                className="min-h-[48px] w-full font-medium"
              >
                {createSubjectsMutation.isPending
                  ? 'Salvando disciplinas...'
                  : 'Concluir'}
              </TextButton>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
