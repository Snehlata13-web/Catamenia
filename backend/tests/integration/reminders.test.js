import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { reminderFor, sendDueReminders } from '../../src/services/reminders.js';
import { addDays } from '../../src/utils/dates.js';
import { signedInUser, startTestApp, stopTestApp, todayKey } from '../helpers.js';

// 8:15 am in India.
const MORNING_IN_INDIA = new Date('2026-12-17T02:45:00Z');

let app;
let fetchSpy;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
const realFetch = globalThis.fetch;
beforeEach(() => {
  // Only Expo's push API is faked; the Cognito key lookup still goes to the test JWKS server.
  fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    if (!String(url).startsWith('https://exp.host/')) return realFetch(url, init);
    const messages = JSON.parse(init.body);
    const data = messages.map(({ to }) => (to.includes('gone') ? { status: 'error', details: { error: 'DeviceNotRegistered' } } : { status: 'ok' }));
    return new Response(JSON.stringify({ data }), { status: 200 });
  });
});
afterEach(() => fetchSpy.mockRestore());

describe('reminderFor', () => {
  it('gives a period heads-up within two days of the expected start, else the daily nudge', () => {
    const today = '2026-12-17';
    expect(reminderFor({ cycleStatus: { nextPeriodExpected: '2026-12-18' }, today }).body).toMatch(/tomorrow/);
    expect(reminderFor({ cycleStatus: { nextPeriodExpected: '2026-12-25' }, today }).title).toBe('Good morning');
    expect(reminderFor({ cycleStatus: { nextPeriodExpected: null }, today }).title).toBe('Good morning');
  });
});

describe('sendDueReminders', () => {
  it('sends one morning push per user, skips users with reminders off, and drops dead tokens', async () => {
    const priya = await signedInUser(app);
    await priya.put('/api/profile/push-token', { token: 'ExponentPushToken[gone-phone]' }).expect(204);
    await priya.put('/api/profile/push-token', { token: 'ExponentPushToken[priya-phone]' }).expect(204);
    await priya.post('/api/cycle/periods', { startDate: addDays(todayKey(), -27) }).expect(201);
    const quiet = await signedInUser(app);
    await quiet.put('/api/profile/push-token', { token: 'ExponentPushToken[quiet-phone]' }).expect(204);
    await quiet.put('/api/profile', { remindersEnabled: false }).expect(200);

    const result = await sendDueReminders(MORNING_IN_INDIA);
    expect(result).toEqual({ users: 1, messages: 2 });
    const pushCalls = () => fetchSpy.mock.calls.filter(([url]) => String(url).startsWith('https://exp.host/'));
    const sent = JSON.parse(pushCalls()[0][1].body);
    expect(sent.map((m) => m.to)).toEqual(['ExponentPushToken[priya-phone]', 'ExponentPushToken[gone-phone]']);

    // Already reminded today, and the uninstalled phone is no longer a target.
    expect(await sendDueReminders(MORNING_IN_INDIA)).toEqual({ users: 0, messages: 0 });
    await sendDueReminders(new Date(MORNING_IN_INDIA.getTime() + 24 * 3600 * 1000));
    expect(JSON.parse(pushCalls().at(-1)[1].body).map((m) => m.to)).toEqual(['ExponentPushToken[priya-phone]']);
  });

  it('sends nothing outside the morning hour', async () => {
    expect(await sendDueReminders(new Date('2026-12-17T10:00:00Z'))).toEqual({ users: 0, messages: 0 });
  });
});
