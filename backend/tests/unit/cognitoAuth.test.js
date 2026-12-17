import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTokenVerifier } from '../../src/services/cognitoAuth.js';

const KEY_ID = 'pool-key';
const CLIENT_ID = 'app-client';
let server;
let issuer;
let privateKey;

beforeAll(async () => {
  const keys = await generateKeyPair('RS256');
  privateKey = keys.privateKey;
  const jwks = { keys: [{ ...(await exportJWK(keys.publicKey)), kid: KEY_ID, alg: 'RS256', use: 'sig' }] };

  // Stands in for https://cognito-idp.<region>.amazonaws.com/<pool>/.well-known/jwks.json
  server = createServer((req, res) => {
    if (req.url !== '/ap-southeast-2_pool/.well-known/jwks.json') return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(jwks));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  issuer = `http://127.0.0.1:${server.address().port}/ap-southeast-2_pool`;
});

afterAll(() => new Promise((resolve) => server.close(resolve)));

function signIdToken({ sub = randomUUID(), tokenIssuer = issuer, kid = KEY_ID, claims = {} } = {}) {
  return new SignJWT({ email: 'priya@example.com', name: '  Priya  ', token_use: 'id', 'cognito:username': sub, ...claims })
    .setProtectedHeader({ alg: 'RS256', kid })
    .setSubject(sub)
    .setIssuer(tokenIssuer)
    .setAudience(CLIENT_ID)
    .setExpirationTime('1h')
    .sign(privateKey);
}

describe('createTokenVerifier with the user pool keys (JWKS)', () => {
  it('accepts an ID token from the pool and app client and returns the identity', async () => {
    const verify = createTokenVerifier({ issuer, clientId: CLIENT_ID });
    const sub = randomUUID();
    await expect(verify(await signIdToken({ sub, claims: { phone_number: '+911234567890' } }))).resolves.toEqual({
      id: sub,
      username: sub,
      email: 'priya@example.com',
      phone: '+911234567890',
      name: 'Priya',
    });
  });

  it('rejects tokens from another pool, an unknown key or another app client', async () => {
    await expect(createTokenVerifier({ issuer, clientId: CLIENT_ID })(await signIdToken({ tokenIssuer: `${issuer}-other` }))).rejects.toThrow();
    await expect(createTokenVerifier({ issuer, clientId: CLIENT_ID })(await signIdToken({ kid: 'unknown' }))).rejects.toThrow();
    await expect(createTokenVerifier({ issuer, clientId: 'other-client' })(await signIdToken())).rejects.toThrow();
  });

  it('rejects access tokens, which carry no email or name', async () => {
    const verify = createTokenVerifier({ issuer, clientId: CLIENT_ID });
    await expect(verify(await signIdToken({ claims: { token_use: 'access' } }))).rejects.toThrow();
  });
});
