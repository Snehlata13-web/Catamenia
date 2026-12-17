import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api, ApiError, type LogInput, type ProfileUpdate } from '@/lib/api';
import type { DayMenu, PeriodEntry, Plan, User, WeeklyMenu } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';

export const keys = {
  me: ['me'] as const,
  cycle: ['cycle'] as const,
  periods: ['periods'] as const,
  plan: ['plan', 'today'] as const,
  streak: ['streak'] as const,
  menu: ['menu'] as const,
  log: (date: string) => ['log', date] as const,
  dishes: ['dishes'] as const,
  menuNutrition: (menu: DayMenu) => ['menu-nutrition', menu] as const,
};

const ANALYZE_DELAY_MS = 500;

const notFoundAsNull = <T,>(promise: Promise<T>) =>
  promise.catch((error) => {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  });

function useSignedIn() {
  return Boolean(useAuth().session);
}

export function useMe() {
  return useQuery({ queryKey: keys.me, queryFn: api.me, enabled: useSignedIn() });
}

export function useWinterMode() {
  return Boolean(useMe().data?.profile.winterMode);
}

export function useCycleStatus() {
  return useQuery({ queryKey: keys.cycle, queryFn: api.cycleStatus, enabled: useSignedIn() });
}

export function usePeriods() {
  return useQuery({ queryKey: keys.periods, queryFn: api.periods, enabled: useSignedIn() });
}

export function useTodayPlan() {
  return useQuery({ queryKey: keys.plan, queryFn: () => notFoundAsNull(api.todayPlan()), enabled: useSignedIn() });
}

export function useStreak() {
  return useQuery({ queryKey: keys.streak, queryFn: api.streak, enabled: useSignedIn() });
}

export function useWeeklyMenu() {
  return useQuery({ queryKey: keys.menu, queryFn: api.menu, enabled: useSignedIn() });
}

export function useDishes() {
  return useQuery({ queryKey: keys.dishes, queryFn: api.dishes, staleTime: Infinity });
}

function useDebounced<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/** Live nutrition of the menu being edited; waits for a pause in editing before asking the server. */
export function useMenuNutrition(menu: DayMenu) {
  const debounced = useDebounced(menu, ANALYZE_DELAY_MS);
  return useQuery({
    queryKey: keys.menuNutrition(debounced),
    queryFn: () => api.analyzeMenu(debounced),
    enabled: useSignedIn(),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
}

export function useLog(date: string) {
  return useQuery({ queryKey: keys.log(date), queryFn: () => notFoundAsNull(api.log(date)), enabled: useSignedIn() });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: ProfileUpdate) => api.updateProfile(changes),
    onSuccess: (user) => {
      queryClient.setQueryData(keys.me, user);
      // Budget, diet and body details change today's add-ons and nutrition targets.
      return Promise.all([keys.cycle, keys.plan, ['menu-nutrition']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
  });
}

/** Changes the daily budget; the server re-chooses today's add-ons for it. */
export function useSetBudget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.setBudget,
    onSuccess: ({ user, plan }: { user: User; plan: Plan | null }) => {
      queryClient.setQueryData(keys.me, user);
      if (plan) queryClient.setQueryData(keys.plan, plan);
    },
  });
}

// Period dates change today's phase, so the server re-plans today and the plan must be refetched.
function useInvalidateCycle() {
  const queryClient = useQueryClient();
  return () => Promise.all([keys.cycle, keys.periods, keys.plan].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}

export function useAddPeriod() {
  const invalidate = useInvalidateCycle();
  return useMutation({ mutationFn: api.addPeriod, onSuccess: invalidate });
}

export function useUpdatePeriod() {
  const invalidate = useInvalidateCycle();
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: Partial<PeriodEntry> }) => api.updatePeriod(id, changes),
    onSuccess: invalidate,
  });
}

export function useDeletePeriod() {
  const invalidate = useInvalidateCycle();
  return useMutation({ mutationFn: api.deletePeriod, onSuccess: invalidate });
}

export function useSaveMenu() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (days: Partial<Record<keyof WeeklyMenu, DayMenu>>) => api.saveMenu(days),
    onSuccess: (menu) => {
      queryClient.setQueryData(keys.menu, menu);
      // Saving the menu re-plans today's meals and add-ons on the server.
      return queryClient.invalidateQueries({ queryKey: keys.plan });
    },
  });
}

export function useSaveLog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ date, log }: { date: string; log: LogInput }) => api.saveLog(date, log),
    onSuccess: (log) => {
      queryClient.setQueryData(keys.log(log.date), log);
      return queryClient.invalidateQueries({ queryKey: keys.plan });
    },
  });
}

export function useGeneratePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (options: { regenerate?: boolean; menu?: DayMenu } = {}) => api.generatePlan(options),
    onSuccess: (plan) => {
      queryClient.setQueryData(keys.plan, plan);
      queryClient.invalidateQueries({ queryKey: keys.streak });
    },
  });
}

/** Ticks a task instantly and rolls back if the server rejects it. */
export function useToggleTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ date, key, done }: { date: string; key: string; done: boolean }) => api.setTaskDone(date, key, done),
    onMutate: async ({ key, done }) => {
      await queryClient.cancelQueries({ queryKey: keys.plan });
      const previous = queryClient.getQueryData<Plan | null>(keys.plan);
      if (previous) {
        queryClient.setQueryData<Plan>(keys.plan, {
          ...previous,
          tasks: previous.tasks.map((task) => (task.key === key ? { ...task, done } : task)),
        });
      }
      return { previous };
    },
    onError: (_error, _vars, context) => queryClient.setQueryData(keys.plan, context?.previous),
    onSuccess: (plan) => queryClient.setQueryData(keys.plan, plan),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.streak }),
  });
}

export function useDeleteAccount() {
  return useMutation({ mutationFn: api.deleteAccount });
}
