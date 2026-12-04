import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ExamInput } from '../../domain/validation';
import { useAuth } from '../auth/AuthProvider';
import { fetchMyExam, saveMyExam, type ExamRecord } from './api';

export const EXAM_QUERY_KEY = ['exam'] as const;

export function useMyExam() {
  const { user } = useAuth();

  return useQuery<ExamRecord | null, Error>({
    queryKey: EXAM_QUERY_KEY,
    queryFn: fetchMyExam,
    enabled: Boolean(user),
  });
}

export function useSaveExam() {
  const queryClient = useQueryClient();

  return useMutation<
    ExamRecord,
    Error,
    { input: ExamInput; existingExamId?: string }
  >({
    mutationFn: ({ input, existingExamId }) =>
      saveMyExam(input, existingExamId),
    onSuccess: (savedExam) => {
      queryClient.setQueryData(EXAM_QUERY_KEY, savedExam);
    },
  });
}
