import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const deleteAuthUser = vi.fn();
vi.mock('../../src/services/cognitoAuth.js', async (importOriginal) => ({ ...(await importOriginal()), deleteAuthUser }));

const { generateKeyPair } = await import('jose');
const { HttpError } = await import('../../src/utils/httpError.js');
const { addDays } = await import('../../src/utils/dates.js');
const { signIdToken, signedInUser, startTestApp, stopTestApp, todayKey } = await import('../helpers.js');

let app;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);

describe('public routes', () => {
  it('serves the health check and the public sign-in settings', async () => {
    await request(app).get('/health').expect(200, { status: 'ok' });
    const { body } = await request(app).get('/api/meta/auth-config').expect(200);
    expect(body).toEqual({ region: 'ap-southeast-2', clientId: 'test-client', endpoint: process.env.COGNITO_ENDPOINT });
  });
});

describe('auth (Cognito ID tokens)', () => {
  beforeEach(() => {
    deleteAuthUser.mockReset();
    deleteAuthUser.mockResolvedValue(undefined);
  });

  it('creates the app account on the first request, using the name from Cognito', async () => {
    const priya = await signedInUser(app, { name: 'Priya Sharma' });
    const { body } = await priya.get('/api/auth/me').expect(200);
    expect(body.user).toMatchObject({
      id: priya.id,
      name: 'Priya Sharma',
      email: priya.email,
      onboardingComplete: false,
      profile: { diet: 'veg', dailyExtraBudget: 40, winterMode: false, remindersEnabled: true },
    });
    await priya.get('/api/auth/me').expect(200);
  });

  it('falls back to the email prefix when no name is set', async () => {
    const token = await signIdToken({ email: 'asha.k@example.com' });
    const { body } = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`).expect(200);
    expect(body.user.name).toBe('asha.k');
  });

  it.each([
    ['missing', null],
    ['malformed', 'not-a-token'],
    ['expired', () => signIdToken({ expiresIn: '-1m' })],
    ['wrong issuer', () => signIdToken({ issuer: 'https://cognito-idp.ap-southeast-2.amazonaws.com/other-pool' })],
    ['wrong app client', () => signIdToken({ audience: 'another-client' })],
    ['access (not ID) token', () => signIdToken({ tokenUse: 'access' })],
    ['wrong signing key', async () => signIdToken({ key: (await generateKeyPair('RS256')).privateKey })],
    ['non-uuid subject', () => signIdToken({ sub: 'admin' })],
  ])('rejects a %s token', async (_label, makeToken) => {
    const token = typeof makeToken === 'function' ? await makeToken() : makeToken;
    const req = request(app).get('/api/profile');
    if (token) req.set('Authorization', `Bearer ${token}`);
    await req.expect(401);
  });

  it('deletes the Cognito login and all app data', async () => {
    const priya = await signedInUser(app);
    await priya.post('/api/cycle/periods', { startDate: addDays(todayKey(), -3) }).expect(201);
    await priya.put('/api/menu', { default: { breakfast: 'Poha', lunch: '', snack: '', dinner: '' } }).expect(200);
    await priya.delete('/api/auth/me').expect(204);
    expect(deleteAuthUser).toHaveBeenCalledWith(priya.id);

    // A still-valid token gets a fresh, empty account rather than the deleted data.
    expect((await priya.get('/api/cycle/periods').expect(200)).body.periods).toEqual([]);
    expect((await priya.get('/api/menu').expect(200)).body.menu.default).toBeNull();
  });

  it('keeps the account when Cognito fails to delete the login', async () => {
    deleteAuthUser.mockRejectedValue(new HttpError(502, 'Could not delete your login right now. Please try again.'));
    const priya = await signedInUser(app);
    await priya.post('/api/cycle/periods', { startDate: addDays(todayKey(), -3) }).expect(201);
    await priya.delete('/api/auth/me').expect(502);
    expect((await priya.get('/api/cycle/periods').expect(200)).body.periods).toHaveLength(1);
  });
});

describe('profile', () => {
  it('updates the profile and completes onboarding', async () => {
    const priya = await signedInUser(app);
    const response = await priya
      .put('/api/profile', { name: 'Priya S', goalMode: 'management', conditions: ['pcos', 'pcos'], diet: 'eggetarian', dailyExtraBudget: 60 })
      .expect(200);
    expect(response.body.user).toMatchObject({
      name: 'Priya S',
      onboardingComplete: true,
      profile: { goalMode: 'management', conditions: ['pcos'], diet: 'eggetarian', dailyExtraBudget: 60 },
    });
  });

  it('saves the phone push token for reminders and rejects anything else', async () => {
    const priya = await signedInUser(app);
    await priya.put('/api/profile/push-token', { token: 'ExponentPushToken[abc-123]' }).expect(204);
    await priya.put('/api/profile/push-token', { token: 'not-a-token' }).expect(400);
    const { body } = await priya.put('/api/profile', { remindersEnabled: false }).expect(200);
    expect(body.user.profile.remindersEnabled).toBe(false);
  });

  it('rejects unknown enum values, empty updates and invalid timezones', async () => {
    const priya = await signedInUser(app);
    await priya.put('/api/profile', { diet: 'keto' }).expect(400);
    await priya.put('/api/profile', {}).expect(400);
    await priya.put('/api/profile', { timezone: 'Mars/Olympus' }).expect(400);
  });
});

describe('cycle', () => {
  it('logs periods and reports the current phase', async () => {
    const priya = await signedInUser(app);
    const today = todayKey();
    const created = await priya.post('/api/cycle/periods', { startDate: addDays(today, -9), endDate: addDays(today, -5) }).expect(201);
    expect(created.body.period).toMatchObject({ startDate: addDays(today, -9), endDate: addDays(today, -5) });

    const { body } = await priya.get('/api/cycle/status').expect(200);
    expect(body.status).toMatchObject({ today, phase: 'follicular', dayOfCycle: 10 });
  });

  it('validates period dates', async () => {
    const priya = await signedInUser(app);
    const today = todayKey();
    await priya.post('/api/cycle/periods', { startDate: addDays(today, 1) }).expect(400);
    await priya.post('/api/cycle/periods', { startDate: addDays(today, -5), endDate: addDays(today, -6) }).expect(400);
    await priya.post('/api/cycle/periods', { startDate: addDays(today, -30), endDate: addDays(today, -10) }).expect(400);
    await priya.post('/api/cycle/periods', { startDate: '2026-02-30' }).expect(400);
  });

  it('rejects a second period too close to an existing one', async () => {
    const priya = await signedInUser(app);
    await priya.post('/api/cycle/periods', { startDate: addDays(todayKey(), -10) }).expect(201);
    await priya.post('/api/cycle/periods', { startDate: addDays(todayKey(), -4) }).expect(409);
  });

  it('updates and deletes only the user’s own periods', async () => {
    const priya = await signedInUser(app);
    const other = await signedInUser(app);
    const { body } = await priya.post('/api/cycle/periods', { startDate: addDays(todayKey(), -3) }).expect(201);
    const url = `/api/cycle/periods/${body.period.id}`;

    await other.patch(url, { endDate: todayKey() }).expect(404);
    await other.delete(url).expect(404);
    const updated = await priya.patch(url, { endDate: todayKey(), flow: 'heavy' }).expect(200);
    expect(updated.body.period).toMatchObject({ endDate: todayKey(), flow: 'heavy' });
    await priya.delete(url).expect(204);
    expect((await priya.get('/api/cycle/periods').expect(200)).body.periods).toEqual([]);
  });
});

describe('daily logs', () => {
  it('upserts a log per date and lists recent logs', async () => {
    const priya = await signedInUser(app);
    const yesterday = addDays(todayKey(), -1);
    await priya.put(`/api/logs/${yesterday}`, { sleepHours: 5.5, bedtime: '02:00', stress: 'high' }).expect(200);
    const updated = await priya.put(`/api/logs/${yesterday}`, { sleepHours: 6, symptoms: ['bloating'] }).expect(200);
    expect(updated.body.log).toMatchObject({ date: yesterday, sleepHours: 6, bedtime: '02:00', stress: 'high', symptoms: ['bloating'] });

    const { body } = await priya.get('/api/logs').expect(200);
    expect(body.logs).toHaveLength(1);
    await priya.get(`/api/logs/${yesterday}`).expect(200);
  });

  it('rejects future dates and invalid values, and 404s on missing logs', async () => {
    const priya = await signedInUser(app);
    await priya.put(`/api/logs/${addDays(todayKey(), 1)}`, { sleepHours: 7 }).expect(400);
    await priya.put(`/api/logs/${todayKey()}`, { bedtime: '25:00' }).expect(400);
    await priya.put(`/api/logs/${todayKey()}`, { energy: 'super' }).expect(400);
    await priya.get('/api/logs/2026-01-01').expect(404);
    await priya.delete('/api/logs/2026-01-01').expect(404);
  });

  it('keeps logs private to each user', async () => {
    const priya = await signedInUser(app);
    const other = await signedInUser(app);
    await priya.put(`/api/logs/${todayKey()}`, { sleepHours: 8 }).expect(200);
    await other.get(`/api/logs/${todayKey()}`).expect(404);
  });
});

describe('menu', () => {
  it('saves a weekly menu and falls back to the default day', async () => {
    const priya = await signedInUser(app);
    const defaultDay = { breakfast: 'Poha', lunch: 'Dal, Rice', snack: 'Biscuits', dinner: 'Roti, Sabzi' };
    const saved = await priya.put('/api/menu', { default: defaultDay }).expect(200);
    expect(saved.body.menu.default).toEqual(defaultDay);

    const today = await priya.get('/api/menu/today').expect(200);
    expect(today.body).toMatchObject({ date: todayKey(), day: 'default', menu: defaultDay });

    await priya.put('/api/menu', { default: { ...defaultDay, snack: 'Chana' } }).expect(200);
    expect((await priya.get('/api/menu').expect(200)).body.menu.default.snack).toBe('Chana');
  });

  it('rejects an empty menu update', async () => {
    const priya = await signedInUser(app);
    await priya.put('/api/menu', {}).expect(400);
  });
});

describe('meta', () => {
  it('returns form options and the food catalogue without auth', async () => {
    const options = await request(app).get('/api/meta/options').expect(200);
    expect(options.body.diets).toEqual(['veg', 'eggetarian', 'nonveg']);
    const foods = await request(app).get('/api/meta/foods').expect(200);
    expect(foods.body.foods.length).toBeGreaterThan(5);
  });

  it('returns 404 JSON for unknown routes and 400 for malformed JSON', async () => {
    await request(app).get('/api/nope').expect(404);
    const priya = await signedInUser(app);
    await request(app)
      .put('/api/profile')
      .set('Authorization', `Bearer ${priya.token}`)
      .set('Content-Type', 'application/json')
      .send('{bad')
      .expect(400);
  });
});
