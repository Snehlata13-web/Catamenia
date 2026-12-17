import { GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { DEFAULT_CYCLE_LENGTH, DEFAULT_PERIOD_LENGTH } from '../constants.js';
import { batchWrite, getDb, queryItems, TABLE, userKey } from '../db/index.js';
import { DEFAULT_TIMEZONE, toDateKey } from '../utils/dates.js';
import { notFound } from '../utils/httpError.js';

const FALLBACK_NAME = 'Friend';
const PROFILE_SK = 'PROFILE';
const MAX_PUSH_TOKENS = 5;

export const DEFAULT_PROFILE = {
  age: null,
  heightCm: null,
  weightKg: null,
  goalMode: 'prevention',
  conditions: [],
  symptoms: [],
  diet: 'veg',
  kitchenAccess: 'none',
  mealSource: 'hostel',
  dailyExtraBudget: 40,
  workoutSpace: 'room',
  workoutMinutes: 20,
  winterMode: false,
  remindersEnabled: true,
  avgCycleLength: DEFAULT_CYCLE_LENGTH,
  avgPeriodLength: DEFAULT_PERIOD_LENGTH,
  language: 'english',
  timezone: DEFAULT_TIMEZONE,
};

const profileKey = (userId) => ({ pk: userKey(userId), sk: PROFILE_SK });

function toUserResponse(item, profile) {
  return {
    id: item.id,
    name: item.name,
    email: item.email,
    phone: item.phone,
    onboardingComplete: item.onboardingComplete,
    createdAt: item.createdAt,
    profile,
  };
}

function defaultName({ name, email }) {
  return name ?? email?.split('@')[0] ?? FALLBACK_NAME;
}

/** Creates the app user (with a default profile) on the first request after a Cognito sign-up. */
export async function ensureUser(identity) {
  const now = new Date().toISOString();
  try {
    await getDb().send(
      new PutCommand({
        TableName: TABLE(),
        Item: {
          ...profileKey(identity.id),
          id: identity.id,
          username: identity.username,
          name: defaultName(identity),
          email: identity.email,
          phone: identity.phone,
          onboardingComplete: false,
          profile: DEFAULT_PROFILE,
          pushTokens: [],
          createdAt: now,
          updatedAt: now,
        },
        ConditionExpression: 'attribute_not_exists(pk)',
      }),
    );
  } catch (error) {
    if (error.name !== 'ConditionalCheckFailedException') throw error;
  }
  return identity.id;
}

export async function getUserWithProfile(userId) {
  const { Item: item } = await getDb().send(new GetCommand({ TableName: TABLE(), Key: profileKey(userId) }));
  if (!item) throw notFound('User not found');
  // Fields added after an account was created fall back to their defaults.
  const profile = { ...DEFAULT_PROFILE, ...item.profile };
  return { user: item, profile, response: toUserResponse(item, profile) };
}

export async function getTodayForUser(userId) {
  const { profile } = await getUserWithProfile(userId);
  return toDateKey(new Date(), profile.timezone);
}

export async function updateProfile(userId, { name, ...profileFields }) {
  const names = { '#profile': 'profile' };
  const values = { ':done': true, ':now': new Date().toISOString() };
  // Saving the profile is the last onboarding step in the app.
  const sets = ['onboardingComplete = :done', 'updatedAt = :now'];
  if (name) {
    names['#name'] = 'name';
    values[':name'] = name;
    sets.push('#name = :name');
  }
  Object.entries(profileFields).forEach(([field, value], index) => {
    names[`#f${index}`] = field;
    values[`:v${index}`] = value;
    sets.push(`#profile.#f${index} = :v${index}`);
  });
  await getDb().send(
    new UpdateCommand({
      TableName: TABLE(),
      Key: profileKey(userId),
      UpdateExpression: `SET ${sets.join(', ')}`,
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: values,
      ConditionExpression: 'attribute_exists(pk)',
    }),
  );
  return (await getUserWithProfile(userId)).response;
}

/** Remembers the phone's Expo push token for reminders; a few devices per user at most. */
export async function savePushToken(userId, token) {
  const { user } = await getUserWithProfile(userId);
  const tokens = [token, ...(user.pushTokens ?? []).filter((existing) => existing !== token)].slice(0, MAX_PUSH_TOKENS);
  await getDb().send(
    new UpdateCommand({
      TableName: TABLE(),
      Key: profileKey(userId),
      UpdateExpression: 'SET pushTokens = :tokens',
      ExpressionAttributeValues: { ':tokens': tokens },
    }),
  );
}

export async function deleteUserData(userId) {
  const items = await queryItems(userKey(userId), { projection: 'pk, sk' });
  await batchWrite(items.map(({ pk, sk }) => ({ DeleteRequest: { Key: { pk, sk } } })));
}
