import { verifyIdToken } from '../services/cognitoAuth.js';
import { ensureUser } from '../services/userService.js';
import { unauthorized } from '../utils/httpError.js';

/** Accepts a Cognito ID token and makes sure the user has an app account. */
export async function requireAuth(req, _res, next) {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) return next(unauthorized());

  let identity;
  try {
    identity = await verifyIdToken(token);
  } catch {
    return next(unauthorized('Invalid or expired token'));
  }

  req.identity = identity;
  req.userId = await ensureUser(identity);
  next();
}
