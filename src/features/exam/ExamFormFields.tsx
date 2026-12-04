import { ENEM_AREAS, ENEM_AREA_KEYS, type EnemAreaKey } from '../../domain/enemStructure';
import {
  examInputSchema,
  firstZodError,
  parsePtBrNumber,
  type AreaWeights,
  type ExamInput,
} from '../../domain/validation';
import { GroupedCard, GroupedRow } from '../../components/ui/GroupedCard';
import { TextButton } from '../../components/ui/TextButton';
import type { ExamRecord } from './api';

export interface ExamFormState {
  name: string;
  dateUndefined: boolean;
  examDate: string;
  dailyHoursText: string;
  targetCourse: string;
  areaWeightsText: Record<EnemAreaKey, string>;
}

function formatNumberPtBr(value: number): string {
  return String(value).replace('.', ',');
}

function createEmptyWeightsText(): Record<EnemAreaKey, string> {
  return {
    linguagens: '',
    humanas: '',
    natureza: '',
    matematica: '',
    redacao: '',
  };
}

export function createInitialExamFormState(
  exam?: ExamRecord | null,
): ExamFormState {
  if (!exam) {
    return {
      name: 'ENEM 2027',
      dateUndefined: true,
      examDate: '',
      dailyHoursText: '',
      targetCourse: '',
      areaWeightsText: createEmptyWeightsText(),
    };
  }

  const areaWeightsText = createEmptyWeightsText();
  if (exam.area_weights) {
    for (const key of ENEM_AREA_KEYS) {
      const value = exam.area_weights[key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        areaWeightsText[key] = formatNumberPtBr(value);
      }
    }
  }

  return {
    name: exam.name,
    dateUndefined: exam.exam_date === null,
    examDate: exam.exam_date ?? '',
    dailyHoursText:
      typeof exam.daily_hours === 'number'
        ? formatNumberPtBr(exam.daily_hours)
        : '',
    targetCourse: exam.target_course ?? '',
    areaWeightsText,
  };
}

export function validateExamForm(
  state: ExamFormState,
  options?: { ignoreOptional?: boolean },
): { data: ExamInput; error: null } | { data: null; error: string } {
  const parsedHours = parsePtBrNumber(state.dailyHoursText);
  if (parsedHours === null) {
    return {
      data: null,
      error: 'Informe quantas horas por dia você pretende estudar.',
    };
  }
  if (Number.isNaN(parsedHours)) {
    return {
      data: null,
      error: 'Digite um número válido em horas por dia (ex.: 2,5).',
    };
  }

  if (!state.dateUndefined && !state.examDate.trim()) {
    return {
      data: null,
      error: 'Escolha a data da prova ou marque "Ainda a definir".',
    };
  }

  let parsedWeights: AreaWeights | null = null;
  if (!options?.ignoreOptional) {
    const collected: AreaWeights = {};
    let hasWeight = false;

    for (const area of ENEM_AREAS) {
      const raw = state.areaWeightsText[area.key];
      const value = parsePtBrNumber(raw);
      if (value === null) {
        continue;
      }
      if (Number.isNaN(value)) {
        return {
          data: null,
          error: `Peso inválido em ${area.label}. Use apenas números.`,
        };
      }
      collected[area.key] = value;
      hasWeight = true;
    }

    parsedWeights = hasWeight ? collected : null;
  }

  const result = examInputSchema.safeParse({
    name: state.name,
    exam_date: state.dateUndefined ? null : state.examDate.trim(),
    daily_hours: parsedHours,
    target_course: options?.ignoreOptional ? null : state.targetCourse,
    area_weights: parsedWeights,
  });

  if (!result.success) {
    return { data: null, error: firstZodError(result.error) };
  }

  return { data: result.data, error: null };
}

interface ExamFieldsProps {
  state: ExamFormState;
  onChange: (next: ExamFormState) => void;
  disabled?: boolean;
}

export function ExamBasicFields({
  state,
  onChange,
  disabled = false,
}: ExamFieldsProps) {
  function adjustDailyHours(delta: number) {
    const current = parsePtBrNumber(state.dailyHoursText);
    const base =
      current === null || Number.isNaN(current)
        ? delta > 0
          ? 0
          : 1
        : current;
    const stepped = Math.round((base + delta) * 2) / 2;
    const clamped = Math.min(16, Math.max(0.5, stepped));
    onChange({ ...state, dailyHoursText: formatNumberPtBr(clamped) });
  }

  return (
    <GroupedCard
      title="Meta e rotina"
      footer="As horas diárias podem ir de 0,5 até 16 horas, com passo de meia hora."
    >
      <GroupedRow showDivider>
        <label
          htmlFor="exam-name"
          className="w-32 shrink-0 text-[15px] font-normal text-ink"
        >
          Nome da meta
        </label>
        <input
          id="exam-name"
          type="text"
          value={state.name}
          onChange={(event) => onChange({ ...state, name: event.target.value })}
          placeholder="ENEM 2027"
          disabled={disabled}
          className="w-full bg-transparent text-right text-[15px] font-normal text-ink placeholder:text-secondary focus:outline-none disabled:opacity-50"
        />
      </GroupedRow>

      <GroupedRow showDivider>
        <label
          htmlFor="exam-date-undefined"
          className="text-[15px] font-normal text-ink"
        >
          Data ainda a definir
        </label>
        <input
          id="exam-date-undefined"
          type="checkbox"
          checked={state.dateUndefined}
          onChange={(event) =>
            onChange({
              ...state,
              dateUndefined: event.target.checked,
              examDate: event.target.checked ? '' : state.examDate,
            })
          }
          disabled={disabled}
          className="h-5 w-5 accent-accent"
        />
      </GroupedRow>

      {!state.dateUndefined ? (
        <GroupedRow showDivider>
          <label
            htmlFor="exam-date"
            className="w-32 shrink-0 text-[15px] font-normal text-ink"
          >
            Data da prova
          </label>
          <input
            id="exam-date"
            type="date"
            value={state.examDate}
            onChange={(event) =>
              onChange({ ...state, examDate: event.target.value })
            }
            disabled={disabled}
            className="bg-transparent text-right text-[15px] font-normal text-ink focus:outline-none disabled:opacity-50"
          />
        </GroupedRow>
      ) : null}

      <GroupedRow>
        <label
          htmlFor="exam-daily-hours"
          className="shrink-0 text-[15px] font-normal text-ink"
        >
          Horas por dia
        </label>
        <div className="flex items-center gap-2">
          <TextButton
            aria-label="Diminuir meia hora"
            disabled={disabled}
            onClick={() => adjustDailyHours(-0.5)}
            className="h-8 w-8 rounded-full border-[0.5px] border-hairline text-[18px]"
          >
            −
          </TextButton>
          <input
            id="exam-daily-hours"
            type="text"
            inputMode="decimal"
            value={state.dailyHoursText}
            onChange={(event) =>
              onChange({ ...state, dailyHoursText: event.target.value })
            }
            placeholder="Ex.: 2,5"
            disabled={disabled}
            className="w-20 bg-transparent text-center text-[15px] font-normal text-ink placeholder:text-secondary focus:outline-none disabled:opacity-50"
          />
          <TextButton
            aria-label="Aumentar meia hora"
            disabled={disabled}
            onClick={() => adjustDailyHours(0.5)}
            className="h-8 w-8 rounded-full border-[0.5px] border-hairline text-[18px]"
          >
            +
          </TextButton>
        </div>
      </GroupedRow>
    </GroupedCard>
  );
}

export function ExamOptionalFields({
  state,
  onChange,
  disabled = false,
}: ExamFieldsProps) {
  function handleWeightChange(area: EnemAreaKey, value: string) {
    onChange({
      ...state,
      areaWeightsText: {
        ...state.areaWeightsText,
        [area]: value,
      },
    });
  }

  return (
    <>
      <GroupedCard title="Curso desejado (opcional)">
        <GroupedRow>
          <label
            htmlFor="exam-target-course"
            className="w-28 shrink-0 text-[15px] font-normal text-ink"
          >
            Curso-alvo
          </label>
          <input
            id="exam-target-course"
            type="text"
            value={state.targetCourse}
            onChange={(event) =>
              onChange({ ...state, targetCourse: event.target.value })
            }
            placeholder="Opcional"
            disabled={disabled}
            className="w-full bg-transparent text-right text-[15px] font-normal text-ink placeholder:text-secondary focus:outline-none disabled:opacity-50"
          />
        </GroupedRow>
      </GroupedCard>

      <GroupedCard
        title="Pesos por área (opcional)"
        footer="Preencha apenas se o seu curso tiver pesos diferentes no SiSU. Deixe em branco se não souber agora."
      >
        {ENEM_AREAS.map((area, index) => {
          const isLast = index === ENEM_AREAS.length - 1;
          const inputId = `exam-weight-${area.key}`;

          return (
            <GroupedRow key={area.key} showDivider={!isLast}>
              <label
                htmlFor={inputId}
                className="text-[15px] font-normal text-ink"
              >
                {area.label}
              </label>
              <input
                id={inputId}
                type="text"
                inputMode="decimal"
                value={state.areaWeightsText[area.key]}
                onChange={(event) =>
                  handleWeightChange(area.key, event.target.value)
                }
                placeholder="Vazio"
                disabled={disabled}
                className="w-24 bg-transparent text-right text-[15px] font-normal text-ink placeholder:text-secondary focus:outline-none disabled:opacity-50"
              />
            </GroupedRow>
          );
        })}
      </GroupedCard>
    </>
  );
}
