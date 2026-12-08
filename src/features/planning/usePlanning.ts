import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PlanItemPatch } from '../../domain/planReorder';
import type { PlannedDay } from '../../domain/planner';
import type {
  PlanItemDetailsUpdate,
  PlanItemInput,
} from '../../domain/validation';
import { useAuth } from '../auth/AuthProvider';
import {
  applyGeneratedWeekPlan,
  applyPlanItemPatches,
  createPlanItem,
  deletePlanItem,
  fetchWeekPlanItems,
  updatePlanItemDetails,
  type PlanItemRecord,
} from './api';

export function planItemsQueryKey(weekStart: string) {
  return ['plan_items', weekStart] as const;
}

export function useWeekPlanItems(weekStart: string) {
  const { user } = useAuth();

  return useQuery<PlanItemRecord[], Error>({
    queryKey: planItemsQueryKey(weekStart),
    queryFn: () => fetchWeekPlanItems(weekStart),
    enabled: Boolean(user && weekStart),
  });
}

export function useApplyGeneratedPlan(weekStart: string) {
  const queryClient = useQueryClient();

  return useMutation<
    PlanItemRecord[],
    Error,
    { days: readonly PlannedDay[]; existingItemIds: readonly string[] }
  >({
    mutationFn: ({ days, existingItemIds }) =>
      applyGeneratedWeekPlan(weekStart, days, existingItemIds),
    onSuccess: (created) => {
      queryClient.setQueryData(planItemsQueryKey(weekStart), created);
      void queryClient.invalidateQueries({
        queryKey: planItemsQueryKey(weekStart),
      });
    },
  });
}

export function useCreatePlanItem(weekStart: string) {
  const queryClient = useQueryClient();

  return useMutation<
    PlanItemRecord,
    Error,
    Omit<PlanItemInput, 'status' | 'position'> & {
      status?: PlanItemInput['status'];
      position?: number;
    }
  >({
    mutationFn: createPlanItem,
    onSuccess: (created) => {
      queryClient.setQueryData<PlanItemRecord[]>(
        planItemsQueryKey(weekStart),
        (prev) => (prev ? [...prev, created] : [created]),
      );
      void queryClient.invalidateQueries({
        queryKey: planItemsQueryKey(weekStart),
      });
    },
  });
}

export function useUpdatePlanItemDetails(weekStart: string) {
  const queryClient = useQueryClient();

  return useMutation<
    PlanItemRecord,
    Error,
    { itemId: string; details: PlanItemDetailsUpdate }
  >({
    mutationFn: ({ itemId, details }) => updatePlanItemDetails(itemId, details),
    onSuccess: (updated) => {
      queryClient.setQueryData<PlanItemRecord[]>(
        planItemsQueryKey(weekStart),
        (prev) => prev?.map((item) => (item.id === updated.id ? updated : item)),
      );
      void queryClient.invalidateQueries({
        queryKey: planItemsQueryKey(weekStart),
      });
    },
  });
}

export function useDeletePlanItem(weekStart: string) {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: deletePlanItem,
    onSuccess: (_data, itemId) => {
      queryClient.setQueryData<PlanItemRecord[]>(
        planItemsQueryKey(weekStart),
        (prev) => prev?.filter((item) => item.id !== itemId),
      );
      void queryClient.invalidateQueries({
        queryKey: planItemsQueryKey(weekStart),
      });
    },
  });
}

/**
 * Atualização otimista para arrastar/reordenar ou trocar o status de um bloco.
 * Em caso de falha no Supabase, reverte imediatamente o estado anterior.
 */
export function useMovePlanItem(weekStart: string) {
  const queryClient = useQueryClient();

  return useMutation<
    void,
    Error,
    { nextItems: PlanItemRecord[]; changed: readonly PlanItemPatch[] },
    { previousItems: PlanItemRecord[] | undefined }
  >({
    mutationFn: ({ changed }) => applyPlanItemPatches(changed),
    onMutate: async ({ nextItems }) => {
      await queryClient.cancelQueries({
        queryKey: planItemsQueryKey(weekStart),
      });
      const previousItems = queryClient.getQueryData<PlanItemRecord[]>(
        planItemsQueryKey(weekStart),
      );
      queryClient.setQueryData(planItemsQueryKey(weekStart), nextItems);
      return { previousItems };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousItems) {
        queryClient.setQueryData(
          planItemsQueryKey(weekStart),
          context.previousItems,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: planItemsQueryKey(weekStart),
      });
    },
  });
}
