import { API_URL } from './apiUrl';
import { refreshSession, signOut, validIdToken } from './auth';
import type { CycleStatus, DailyLog, DayMenu, Dish, MenuDayKey, MenuNutrition, PeriodEntry, Plan, Profile, User, WeeklyMenu } from './types';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function send(method: string, path: string, body: unknown, token: string | undefined) {
  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the Catamenia server. Is the backend running on the same Wi-Fi?');
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = await validIdToken();
  let response = await send(method, path, body, token);

  // The server can still refuse a token (e.g. it was revoked): refresh once, and if it is refused
  // again, sign out so the user lands on the sign-in screen.
  if (response.status === 401 && token) {
    const refreshed = await refreshSession();
    response = await send(method, path, body, refreshed?.idToken);
    if (response.status === 401) await signOut();
  }

  if (response.status === 204) return undefined as T;
  const json = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, json?.error?.message ?? 'Something went wrong');
  return json as T;
}

export type ProfileUpdate = Partial<Profile> & { name?: string };
export type LogInput = Partial<Omit<DailyLog, 'date'>>;

export const api = {
  me: () => request<{ user: User }>('GET', '/auth/me').then((r) => r.user),
  deleteAccount: () => request<void>('DELETE', '/auth/me'),
  updateProfile: (changes: ProfileUpdate) => request<{ user: User }>('PUT', '/profile', changes).then((r) => r.user),

  cycleStatus: () => request<{ status: CycleStatus }>('GET', '/cycle/status').then((r) => r.status),
  periods: () => request<{ periods: PeriodEntry[] }>('GET', '/cycle/periods').then((r) => r.periods),
  addPeriod: (period: Partial<PeriodEntry> & { startDate: string }) =>
    request<{ period: PeriodEntry }>('POST', '/cycle/periods', period).then((r) => r.period),
  updatePeriod: (id: string, changes: Partial<PeriodEntry>) =>
    request<{ period: PeriodEntry }>('PATCH', `/cycle/periods/${id}`, changes).then((r) => r.period),
  deletePeriod: (id: string) => request<void>('DELETE', `/cycle/periods/${id}`),

  log: (date: string) => request<{ log: DailyLog }>('GET', `/logs/${date}`).then((r) => r.log),
  saveLog: (date: string, log: LogInput) => request<{ log: DailyLog }>('PUT', `/logs/${date}`, log).then((r) => r.log),

  menu: () => request<{ menu: WeeklyMenu }>('GET', '/menu').then((r) => r.menu),
  saveMenu: (days: Partial<Record<keyof WeeklyMenu, DayMenu>>) =>
    request<{ menu: WeeklyMenu }>('PUT', '/menu', days).then((r) => r.menu),
  analyzeMenu: (menu: DayMenu) => request<{ nutrition: MenuNutrition }>('POST', '/menu/analyze', { menu }).then((r) => r.nutrition),
  dishes: () => request<{ dishes: Dish[] }>('GET', '/meta/dishes').then((r) => r.dishes),
  todayMenu: () => request<{ date: string; day: string | null; menu: DayMenu }>('GET', '/menu/today'),

  todayPlan: () => request<{ plan: Plan }>('GET', '/plans/today').then((r) => r.plan),
  generatePlan: (options: { regenerate?: boolean; menu?: DayMenu } = {}) =>
    request<{ plan: Plan }>('POST', '/plans/today', options).then((r) => r.plan),
  setTaskDone: (date: string, key: string, done: boolean) =>
    request<{ plan: Plan }>('PATCH', `/plans/${date}/tasks/${encodeURIComponent(key)}`, { done }).then((r) => r.plan),
  setBudget: (dailyExtraBudget: number) => request<{ user: User; plan: Plan | null }>('PUT', '/plans/today/budget', { dailyExtraBudget }),
  streak: () => request<{ streak: number; todayComplete: boolean }>('GET', '/plans/streak'),

  scanUploadUrl: (contentType: 'image/jpeg' | 'image/png') =>
    request<{ key: string; uploadUrl: string; headers: Record<string, string> }>('POST', '/menu/scan/upload-url', { contentType }),
  scanMenu: async (key: string, day: MenuDayKey) => {
    const result = await request<{
      menu: DayMenu;
      menus?: Partial<Record<MenuDayKey, DayMenu>>;
      source: 'textract' | 'bedrock' | 'gemini';
    }>('POST', '/menu/scan', { key, day });
    return result.menus ?? { [day]: result.menu };
  },
  savePushToken: (token: string) => request<void>('PUT', '/profile/push-token', { token }),
};
