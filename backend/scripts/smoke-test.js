// End-to-end check against the deployed AWS stack: Cognito sign-in, then the main API flow for one test user.
// Usage: set SMOKE_API_URL, TEST_USER_EMAIL and TEST_USER_PASSWORD in backend/.env, then npm run smoke.
// The test user is created and confirmed in Cognito on the first run (needs `aws configure` credentials).
import { AdminConfirmSignUpCommand, CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';

const { SMOKE_API_URL, TEST_USER_EMAIL, TEST_USER_PASSWORD } = process.env;

function requireEnv() {
  const missing = Object.entries({ SMOKE_API_URL, TEST_USER_EMAIL, TEST_USER_PASSWORD })
    .filter(([, value]) => !value)
    .map(([key]) => key);
  if (missing.length > 0) throw new Error(`Set these in backend/.env first: ${missing.join(', ')}`);
}

const API = () => SMOKE_API_URL.replace(/\/+$/, '');

const dateKey = (offsetDays) => {
  const date = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date);
};

async function cognitoCall(config, target, body) {
  const response = await fetch(config.endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-amz-json-1.1', 'X-Amz-Target': `AWSCognitoIdentityProviderService.${target}` },
    body: JSON.stringify({ ClientId: config.clientId, ...body }),
  });
  const json = await response.json().catch(() => ({}));
  return { ok: response.ok, type: json.__type, body: json };
}

async function signIn(config) {
  const result = await cognitoCall(config, 'InitiateAuth', {
    AuthFlow: 'USER_PASSWORD_AUTH',
    AuthParameters: { USERNAME: TEST_USER_EMAIL, PASSWORD: TEST_USER_PASSWORD },
  });
  return result.ok ? result.body.AuthenticationResult.IdToken : null;
}

async function createTestUser(config, userPoolId) {
  const signUp = await cognitoCall(config, 'SignUp', {
    Username: TEST_USER_EMAIL,
    Password: TEST_USER_PASSWORD,
    UserAttributes: [{ Name: 'email', Value: TEST_USER_EMAIL }, { Name: 'name', Value: 'Test User' }],
  });
  if (!signUp.ok && signUp.type !== 'UsernameExistsException') throw new Error(`Sign-up failed: ${signUp.body.message}`);
  if (!userPoolId) throw new Error('Login failed. Confirm the test user (or set SMOKE_USER_POOL_ID to let this script do it).');
  const cognito = new CognitoIdentityProviderClient({ region: config.region });
  await cognito.send(new AdminConfirmSignUpCommand({ UserPoolId: userPoolId, Username: TEST_USER_EMAIL })).catch(() => {});
  console.log(`Created and confirmed test user ${TEST_USER_EMAIL}`);
}

function apiClient(token) {
  return async (method, path, body) => {
    const response = await fetch(`${API()}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    const json = text ? JSON.parse(text) : null;
    const ok = response.ok || (method === 'POST' && path === '/cycle/periods' && response.status === 409);
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${method.padEnd(5)} ${path.padEnd(22)} ${response.status}`);
    if (!ok) throw new Error(JSON.stringify(json));
    return json;
  };
}

async function main() {
  requireEnv();
  const config = await (await fetch(`${API()}/meta/auth-config`)).json();
  let token = await signIn(config);
  if (!token) {
    await createTestUser(config, process.env.SMOKE_USER_POOL_ID);
    token = await signIn(config);
  }
  if (!token) throw new Error('Cognito login failed: check TEST_USER_EMAIL / TEST_USER_PASSWORD');
  console.log('PASS  Cognito login');

  const call = apiClient(token);
  await call('GET', '/auth/me');
  await call('PUT', '/profile', { symptoms: ['bloating', 'sugar_cravings'], diet: 'eggetarian', dailyExtraBudget: 40, workoutMinutes: 20, winterMode: true });
  await call('POST', '/cycle/periods', { startDate: dateKey(-9), endDate: dateKey(-5) });
  await call('PUT', '/menu', {
    default: { breakfast: 'Poha, Chai', lunch: 'Rajma, Rice, Roti, Salad', snack: 'Biscuits, Chai', dinner: 'Dal Tadka, Roti, Mix Veg' },
  });
  await call('PUT', `/logs/${dateKey(-1)}`, { sleepHours: 6.5, bedtime: '01:30', energy: 'moderate', stress: 'high' });
  const { plan } = await call('POST', '/plans/today', { regenerate: true });
  await call('POST', '/menu/scan/upload-url', { contentType: 'image/jpeg' });

  const { budget, workout } = plan.content;
  console.log('\n--- Today\'s plan ---');
  console.log(`Coach: ${plan.source === 'ai' ? 'Bedrock agent' : 'rule-based (Bedrock not used, check the Lambda logs in CloudWatch)'}`);
  console.log(`Phase: ${plan.phase} (day ${plan.dayOfCycle})`);
  console.log(`Insight: ${plan.content.insight}`);
  console.log(`Snack tweaks: ${plan.content.menuAudit.snack.tweaks.join(' | ')}`);
  console.log(`Add-ons: ₹${budget.total} of ₹${budget.dailyExtraBudget} -> ${[...budget.boosters, ...budget.addOns].map((i) => `${i.name} ₹${i.price}`).join(', ')}`);
  console.log(`Workout: ${workout.totalMinutes} min, ${workout.exercises.map((e) => e.name).join(', ')}`);
  console.log(`Sleep fix: ${plan.content.sleepFix.habit}`);
}

main().catch((error) => {
  console.error(`\nSmoke test failed: ${error.message}`);
  process.exit(1);
});
