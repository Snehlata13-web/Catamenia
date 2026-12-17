import { Router } from 'express';
import { deleteAuthUser } from '../services/cognitoAuth.js';
import { deleteUserData, getUserWithProfile } from '../services/userService.js';

/** Sign-up and sign-in happen in the app through Cognito; these routes manage the app account. */
export function authRoutes() {
  const router = Router();

  router.get('/me', async (req, res) => {
    res.json({ user: (await getUserWithProfile(req.userId)).response });
  });

  // Deletes the Cognito login first, so a failure there leaves the account intact and the user can retry.
  router.delete('/me', async (req, res) => {
    await deleteAuthUser(req.identity.username);
    await deleteUserData(req.userId);
    res.status(204).end();
  });

  return router;
}
