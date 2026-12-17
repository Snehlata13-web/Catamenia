import { AdminDeleteUserCommand, CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';
import { env } from '../config/env.js';
import { awsClientConfig } from '../db/index.js';
import { HttpError } from '../utils/httpError.js';

const ALGORITHMS = ['RS256'];

const claimsSchema = z.object({
  sub: z.string().regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/),
  token_use: z.literal('id'),
  'cognito:username': z.string().min(1),
  email: z.string().optional(),
  phone_number: z.string().optional(),
  name: z.string().optional(),
});

function cleanName(name) {
  return name?.trim() ? name.trim().slice(0, 80) : null;
}

/**
 * Verifies Cognito ID tokens (they carry the email and name the app account starts with) against the
 * user pool's published keys, pinned to the pool, the app client and RS256.
 */
export function createTokenVerifier({ issuer, clientId }) {
  const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));

  return async function verifyIdToken(token) {
    const { payload } = await jwtVerify(token, jwks, { issuer, audience: clientId, algorithms: ALGORITHMS });
    const claims = claimsSchema.parse(payload);
    return {
      id: claims.sub,
      username: claims['cognito:username'],
      email: claims.email || null,
      phone: claims.phone_number || null,
      name: cleanName(claims.name),
    };
  };
}

let defaultVerifier = null;

export function verifyIdToken(token) {
  defaultVerifier ??= createTokenVerifier({ issuer: env.COGNITO_ISSUER, clientId: env.COGNITO_CLIENT_ID });
  return defaultVerifier(token);
}

let cognito = null;

function getCognito() {
  cognito ??= new CognitoIdentityProviderClient(awsClientConfig(env.COGNITO_ENDPOINT));
  return cognito;
}

/** Removes the Cognito login. A login that is already gone counts as removed. */
export async function deleteAuthUser(username) {
  try {
    await getCognito().send(new AdminDeleteUserCommand({ UserPoolId: env.COGNITO_USER_POOL_ID, Username: username }));
  } catch (error) {
    if (error.name === 'UserNotFoundException') return;
    console.warn(`Could not delete the Cognito login: ${error.message}`);
    throw new HttpError(502, 'Could not delete your login right now. Please try again.');
  }
}
