import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthProvider';
import type { PlanItemRecord } from '../planning/api';
import {
  createStudyLog,
  deleteStudyLog,
  fetchStudyLogs,
  fetchTodayPendingPlanItems,
  type CreateStudyLogResult,
  type StudyLogRecord,
} from './api';

export const STUDY_LOGS_QUERY_KEY = ['study_logs'] as const;

export function todayPlanItemsQueryKey(todayIso: string) {
  return ['today_plan_items', todayIso] as const;
}

export function useStudyLogs() {
  const { user } = useAuth();

  return useQuery<StudyLogRecord[], Error>({
    queryKey: STUDY_LOGS_QUERY_KEY,
    queryFn: fetchStudyLogs,
    enabled: Boolean(user),
  });
}

export function useTodayPendingPlanItems(todayIso: string) {
  const { user } = useAuth();

  return useQuery<PlanItemRecord[], Error>({
    queryKey: todayPlanItemsQueryKey(todayIso),
    queryFn: () => fetchTodayPendingPlanItems(todayIso),
    enabled: Boolean(user && todayIso),
  });
}

export function useCreateStudyLog() {
  const queryClient = useQueryClient();

  return useMutation<
    CreateStudyLogResult,
    Error,
    {
      input: Parameters<typeof createStudyLog>[0];
      completePlanItem?: boolean;
    }
  >({
    mutationFn: ({ input, completePlanItem }) =>
      createStudyLog(input, { completePlanItem }),
    onSuccess: ({ log }) => {
      queryClient.setQueryData<StudyLogRecord[]>(
        STUDY_LOGS_QUERY_KEY,
        (prev) => (prev ? [log, ...prev] : [log]),
      );
      void queryClient.invalidateQueries({ queryKey: STUDY_LOGS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['plan_items'] });
      void queryClient.invalidateQueries({ queryKey: ['today_plan_items'] });
    },
  });
}

export function useDeleteStudyLog() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: deleteStudyLog,
    onSuccess: (_data, deletedId) => {
      queryClient.setQueryData<StudyLogRecord[]>(
        STUDY_LOGS_QUERY_KEY,
        (prev) => prev?.filter((item) => item.id !== deletedId),
      );
      void queryClient.invalidateQueries({ queryKey: STUDY_LOGS_QUERY_KEY });
    },
  });
}
