import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { EnemAreaKey } from '../../domain/enemStructure';
import type { TopicStatus } from '../../domain/progress';
import { useAuth } from '../auth/AuthProvider';
import {
  createSubject,
  createSubjectsBatch,
  createTopic,
  deleteSubject,
  deleteTopic,
  fetchAllTopics,
  fetchSubjects,
  importTopicsBatch,
  updateTopicStatus,
  updateTopicTitle,
  type SubjectRecord,
  type TopicRecord,
} from './api';

export function subjectsQueryKey(examId: string | undefined) {
  return ['subjects', examId] as const;
}

export const TOPICS_QUERY_KEY = ['topics'] as const;

export function useSubjects(examId: string | undefined) {
  const { user } = useAuth();

  return useQuery<SubjectRecord[], Error>({
    queryKey: subjectsQueryKey(examId),
    queryFn: () => {
      if (!examId) {
        return Promise.resolve([]);
      }
      return fetchSubjects(examId);
    },
    enabled: Boolean(user && examId),
  });
}

export function useAllTopics() {
  const { user } = useAuth();

  return useQuery<TopicRecord[], Error>({
    queryKey: TOPICS_QUERY_KEY,
    queryFn: fetchAllTopics,
    enabled: Boolean(user),
  });
}

export function useCreateSubject(examId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<
    SubjectRecord,
    Error,
    { name: string; area: EnemAreaKey; color: string; position: number }
  >({
    mutationFn: (input) => {
      if (!examId) {
        throw new Error('Cadastre sua prova antes de adicionar disciplinas.');
      }
      return createSubject(examId, input);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: subjectsQueryKey(examId) });
    },
  });
}

export function useCreateSubjectsBatch(examId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<
    SubjectRecord[],
    Error,
    Array<{ name: string; area: EnemAreaKey; color: string; position: number }>
  >({
    mutationFn: (inputs) => {
      if (!examId) {
        throw new Error('Cadastre sua prova antes de adicionar disciplinas.');
      }
      return createSubjectsBatch(examId, inputs);
    },
    onSuccess: (created) => {
      queryClient.setQueryData<SubjectRecord[]>(
        subjectsQueryKey(examId),
        (prev) => (prev ? [...prev, ...created] : created),
      );
      void queryClient.invalidateQueries({ queryKey: subjectsQueryKey(examId) });
    },
  });
}

export function useDeleteSubject(examId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: deleteSubject,
    onSuccess: (_data, deletedId) => {
      queryClient.setQueryData<SubjectRecord[]>(
        subjectsQueryKey(examId),
        (prev) => prev?.filter((subject) => subject.id !== deletedId),
      );
      queryClient.setQueryData<TopicRecord[]>(TOPICS_QUERY_KEY, (prev) =>
        prev?.filter((topic) => topic.subject_id !== deletedId),
      );
      void queryClient.invalidateQueries({ queryKey: subjectsQueryKey(examId) });
      void queryClient.invalidateQueries({ queryKey: TOPICS_QUERY_KEY });
    },
  });
}

export function useCreateTopic() {
  const queryClient = useQueryClient();

  return useMutation<
    TopicRecord,
    Error,
    { subjectId: string; title: string; position: number }
  >({
    mutationFn: ({ subjectId, title, position }) =>
      createTopic(subjectId, title, position),
    onSuccess: (created) => {
      queryClient.setQueryData<TopicRecord[]>(TOPICS_QUERY_KEY, (prev) =>
        prev ? [...prev, created] : [created],
      );
      void queryClient.invalidateQueries({ queryKey: TOPICS_QUERY_KEY });
    },
  });
}

export function useImportTopics() {
  const queryClient = useQueryClient();

  return useMutation<
    TopicRecord[],
    Error,
    { subjectId: string; titles: readonly string[]; startPosition: number }
  >({
    mutationFn: ({ subjectId, titles, startPosition }) =>
      importTopicsBatch(subjectId, titles, startPosition),
    onSuccess: (created) => {
      queryClient.setQueryData<TopicRecord[]>(TOPICS_QUERY_KEY, (prev) =>
        prev ? [...prev, ...created] : created,
      );
      void queryClient.invalidateQueries({ queryKey: TOPICS_QUERY_KEY });
    },
  });
}

export function useUpdateTopicTitle() {
  const queryClient = useQueryClient();

  return useMutation<TopicRecord, Error, { topicId: string; title: string }>({
    mutationFn: ({ topicId, title }) => updateTopicTitle(topicId, title),
    onSuccess: (updated) => {
      queryClient.setQueryData<TopicRecord[]>(TOPICS_QUERY_KEY, (prev) =>
        prev?.map((topic) => (topic.id === updated.id ? updated : topic)),
      );
      void queryClient.invalidateQueries({ queryKey: TOPICS_QUERY_KEY });
    },
  });
}

/**
 * Troca o estado de um tópico de forma otimista, revertendo e avisando se falhar.
 */
export function useUpdateTopicStatus() {
  const queryClient = useQueryClient();

  return useMutation<
    TopicRecord,
    Error,
    { topicId: string; status: TopicStatus },
    { previousTopics: TopicRecord[] | undefined }
  >({
    mutationFn: ({ topicId, status }) => updateTopicStatus(topicId, status),
    onMutate: async ({ topicId, status }) => {
      await queryClient.cancelQueries({ queryKey: TOPICS_QUERY_KEY });
      const previousTopics =
        queryClient.getQueryData<TopicRecord[]>(TOPICS_QUERY_KEY);

      queryClient.setQueryData<TopicRecord[]>(TOPICS_QUERY_KEY, (prev) =>
        prev?.map((topic) =>
          topic.id === topicId ? { ...topic, status } : topic,
        ),
      );

      return { previousTopics };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousTopics) {
        queryClient.setQueryData(TOPICS_QUERY_KEY, context.previousTopics);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: TOPICS_QUERY_KEY });
    },
  });
}

export function useDeleteTopic() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: deleteTopic,
    onSuccess: (_data, topicId) => {
      queryClient.setQueryData<TopicRecord[]>(TOPICS_QUERY_KEY, (prev) =>
        prev?.filter((topic) => topic.id !== topicId),
      );
      void queryClient.invalidateQueries({ queryKey: TOPICS_QUERY_KEY });
    },
  });
}
