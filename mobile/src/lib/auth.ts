import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL, devHost } from './apiUrl';

/**
 * Email + password sign-in with Amazon Cognito, called directly over its JSON API (no SDK needed).
 * The ID token is what the Catamenia API accepts; it is refreshed with the refresh token before it expires.
 */

export type AuthUser = { id: string; email: string | null; name: string | null };
export type Session = { idToken: string; refreshToken: string; expiresAt: number; user: AuthUser };
type AuthConfig = { region: string; clientId: string; endpoint: string };

const STORAGE_KEY = 'catamenia.session';
const REFRESH_MARGIN_MS = 60_000;
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0']);

export class AuthError extends Error {
  constructor(
    public type: string,
    message: string,
  ) {
    super(message);
  }
}

let config: Promise<AuthConfig> | null = null;
let session: Session | null = null;
let loaded: Promise<Session | null> | null = null;
let refreshing: Promise<Session | null> | null = null;
const listeners = new Set<(session: Session | null) => void>();

/** The pool settings come from the API, so the app only needs to know the API address. */
function authConfig() {
  config ??= fetch(`${API_URL}/meta/auth-config`)
    .then((response) => {
      if (!response.ok) throw new Error('auth config');
      return response.json() as Promise<AuthConfig>;
    })
    .then((value) => {
      // Locally the Cognito emulator runs next to the API, on the same machine as the Expo dev server.
      const endpoint = new URL(value.endpoint);
      if (LOCAL_HOSTS.has(endpoint.hostname)) endpoint.hostname = devHost();
      return { ...value, endpoint: endpoint.toString() };
    })
    .catch((error) => {
      config = null;
      throw new AuthError('NetworkError', String(error));
    });
  return config;
}

async function cognito<T>(target: string, body: Record<string, unknown>): Promise<T> {
  const { clientId, endpoint } = await authConfig();
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-amz-json-1.1', 'X-Amz-Target': `AWSCognitoIdentityProviderService.${target}` },
      body: JSON.stringify({ ClientId: clientId, ...body }),
    });
  } catch {
    throw new AuthError('NetworkError', 'network');
  }
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new AuthError(String(json.__type ?? 'UnknownError').split('#').pop() ?? 'UnknownError', json.message ?? '');
  return json as T;
}

function decodePayload(token: string): Record<string, unknown> {
  const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const json = decodeURIComponent(
    Array.from(atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')), (c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''),
  );
  return JSON.parse(json);
}

function toSession(idToken: string, refreshToken: string): Session {
  const claims = decodePayload(idToken);
  return {
    idToken,
    refreshToken,
    expiresAt: Number(claims.exp) * 1000,
    user: { id: String(claims.sub), email: (claims.email as string) ?? null, name: (claims.name as string) ?? null },
  };
}

async function setSession(next: Session | null) {
  session = next;
  if (next) await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  else await AsyncStorage.removeItem(STORAGE_KEY);
  listeners.forEach((listener) => listener(next));
}

/** The saved session from the last app run, if any. */
export function loadSession() {
  loaded ??= AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
    session = saved ? (JSON.parse(saved) as Session) : null;
    return session;
  });
  return loaded;
}

export function onSessionChange(listener: (session: Session | null) => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

type AuthResult = { AuthenticationResult: { IdToken: string; RefreshToken?: string } };

export async function signIn(email: string, password: string) {
  const { AuthenticationResult } = await cognito<AuthResult>('InitiateAuth', {
    AuthFlow: 'USER_PASSWORD_AUTH',
    AuthParameters: { USERNAME: email, PASSWORD: password },
  });
  await setSession(toSession(AuthenticationResult.IdToken, AuthenticationResult.RefreshToken ?? ''));
}

export async function signUp({ name, email, password }: { name: string; email: string; password: string }) {
  await cognito('SignUp', {
    Username: email,
    Password: password,
    UserAttributes: [
      { Name: 'email', Value: email },
      { Name: 'name', Value: name },
    ],
  });
}

export const confirmSignUp = (email: string, code: string) => cognito('ConfirmSignUp', { Username: email, ConfirmationCode: code });
export const resendCode = (email: string) => cognito('ResendConfirmationCode', { Username: email });

export async function signOut() {
  const current = session;
  await setSession(null);
  // Revoking the refresh token is best effort; the session is already gone from this device.
  if (current?.refreshToken) cognito('RevokeToken', { Token: current.refreshToken }).catch(() => {});
}

/** Gets a fresh ID token with the refresh token; a refused refresh token signs her out. */
export function refreshSession() {
  refreshing ??= (async () => {
    const current = session ?? (await loadSession());
    if (!current) return null;
    try {
      const { AuthenticationResult } = await cognito<AuthResult>('InitiateAuth', {
        AuthFlow: 'REFRESH_TOKEN_AUTH',
        AuthParameters: { REFRESH_TOKEN: current.refreshToken },
      });
      const next = toSession(AuthenticationResult.IdToken, current.refreshToken);
      await setSession(next);
      return next;
    } catch (error) {
      if (error instanceof AuthError && error.type === 'NetworkError') return current;
      await setSession(null);
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** The ID token to send to the API, refreshed first when it is about to expire. */
export async function validIdToken() {
  const current = session ?? (await loadSession());
  if (!current) return undefined;
  if (current.expiresAt - REFRESH_MARGIN_MS > Date.now()) return current.idToken;
  return (await refreshSession())?.idToken;
}

const FRIENDLY_AUTH_ERRORS: Record<string, string> = {
  NotAuthorizedException: 'Email or password is incorrect.',
  UserNotFoundException: 'Email or password is incorrect.',
  UsernameExistsException: 'An account with this email already exists. Try signing in instead.',
  InvalidPasswordException: 'Choose a stronger password with at least 8 characters.',
  CodeMismatchException: 'That code is not right. Check the email and try again.',
  ExpiredCodeException: 'This code has expired. Send yourself a new one.',
  LimitExceededException: 'Too many attempts just now. Please wait a few minutes and try again.',
  TooManyRequestsException: 'Too many attempts just now. Please wait a few minutes and try again.',
  CodeDeliveryFailureException: 'We could not send the email right now. Please try again in a few minutes.',
  InvalidParameterException: 'That email address doesn’t look right.',
  NetworkError: 'Can’t reach the server. Check your internet connection.',
};

/** Turns Cognito error types into a calm, user-facing message. */
export function friendlyAuthError(error: unknown) {
  const type = error instanceof AuthError ? error.type : 'UnknownError';
  return FRIENDLY_AUTH_ERRORS[type] ?? 'Something went wrong. Please try again.';
}

export const isUnconfirmed = (error: unknown) => error instanceof AuthError && error.type === 'UserNotConfirmedException';
