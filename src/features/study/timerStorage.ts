import { z } from 'zod';

const persistedTimerSchema = z.object({
  status: z.enum(['running', 'paused']),
  startedAtMs: z.number().finite().positive(),
  pausedTotalMs: z.number().finite().min(0),
  pausedAtMs: z.number().finite().positive().nullable(),
  subjectId: z.string().uuid(),
  topicId: z.string().uuid().nullable(),
  planItemId: z.string().uuid().nullable(),
});

export type PersistedTimerState = z.output<typeof persistedTimerSchema>;

function storageKeyForUser(userId: string): string {
  return `omnistudy.studyTimer.v1.${userId}`;
}

export function loadPersistedTimer(
  userId: string | undefined,
): PersistedTimerState | null {
  if (!userId || typeof window === 'undefined') {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(storageKeyForUser(userId));
    if (!raw) {
      return null;
    }
    const parsedJson: unknown = JSON.parse(raw);
    const parsed = persistedTimerSchema.safeParse(parsedJson);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function savePersistedTimer(
  userId: string | undefined,
  state: PersistedTimerState,
): void {
  if (!userId || typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(
      storageKeyForUser(userId),
      JSON.stringify(state),
    );
  } catch {
    // Ignora caso o navegador bloqueie o armazenamento local.
  }
}

export function clearPersistedTimer(userId: string | undefined): void {
  if (!userId || typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.removeItem(storageKeyForUser(userId));
  } catch {
    // Ignora caso o navegador bloqueie o armazenamento local.
  }
}
