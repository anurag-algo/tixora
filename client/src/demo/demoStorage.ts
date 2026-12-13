import { createInitialDemoState, type DemoState } from './demoSeedData';

export const DEMO_STORAGE_KEY = 'tixora_demo_state_v1';

let fallbackMemoryState: DemoState | null = null;

function cloneState(state: DemoState): DemoState {
  return JSON.parse(JSON.stringify(state)) as DemoState;
}

export function loadDemoState(): DemoState {
  if (typeof window === 'undefined' || !window.localStorage) {
    if (!fallbackMemoryState) {
      fallbackMemoryState = createInitialDemoState();
    }
    return cloneState(fallbackMemoryState);
  }

  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialDemoState();
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
      return cloneState(initial);
    }

    const parsed = JSON.parse(raw) as Partial<DemoState> | null;
    if (
      !parsed ||
      parsed.version !== 1 ||
      !Array.isArray(parsed.users) ||
      !Array.isArray(parsed.events) ||
      !Array.isArray(parsed.bookings)
    ) {
      const initial = createInitialDemoState();
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
      return cloneState(initial);
    }

    return cloneState({
      version: 1,
      currentUserId: typeof parsed.currentUserId === 'string' ? parsed.currentUserId : null,
      users: parsed.users,
      events: parsed.events,
      bookings: parsed.bookings,
      idempotencyRecords: Array.isArray(parsed.idempotencyRecords) ? parsed.idempotencyRecords : [],
    });
  } catch {
    if (!fallbackMemoryState) {
      fallbackMemoryState = createInitialDemoState();
    }
    return cloneState(fallbackMemoryState);
  }
}

export function saveDemoState(state: DemoState): void {
  const snapshot = cloneState(state);
  fallbackMemoryState = snapshot;

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Fallback memory copy remains updated if storage quota is exceeded
    }
  }
}

export function resetDemoState(): DemoState {
  const fresh = createInitialDemoState();
  saveDemoState(fresh);
  return fresh;
}
