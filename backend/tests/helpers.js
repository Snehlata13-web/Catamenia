import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closeDatabase, initDatabase } from '../src/db/index.js';
import { toDateKey } from '../src/utils/dates.js';

export const todayKey = () => toDateKey(new Date(), 'Asia/Kolkata');

export async function startTestApp() {
  await initDatabase();
  return createApp();
}

export const stopTestApp = closeDatabase;

const issuer = () => `${process.env.COGNITO_ENDPOINT}/${process.env.COGNITO_USER_POOL_ID}`;

/** Signs an ID token the way the Cognito user pool does. */
export function signIdToken({ sub = randomUUID(), email, name, issuer: tokenIssuer, audience, tokenUse = 'id', expiresIn = '1h', key } = {}) {
  return new SignJWT({ email, name, token_use: tokenUse, 'cognito:username': sub })
    .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
    .setSubject(sub)
    .setIssuer(tokenIssuer ?? issuer())
    .setAudience(audience ?? process.env.COGNITO_CLIENT_ID)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(key ?? globalThis.testSigningKey);
}

let userCounter = 0;

/** A signed-in Cognito user (her app account is created on the first request) with request helpers. */
export async function signedInUser(app, { name = 'Priya', email } = {}) {
  userCounter += 1;
  const id = randomUUID();
  const userEmail = email ?? `user${userCounter}@example.com`;
  const token = await signIdToken({ sub: id, email: userEmail, name });
  const auth = { Authorization: `Bearer ${token}` };
  return {
    id,
    email: userEmail,
    token,
    get: (url) => request(app).get(url).set(auth),
    post: (url, body) => request(app).post(url).set(auth).send(body),
    put: (url, body) => request(app).put(url).set(auth).send(body),
    patch: (url, body) => request(app).patch(url).set(auth).send(body),
    delete: (url) => request(app).delete(url).set(auth),
  };
}
