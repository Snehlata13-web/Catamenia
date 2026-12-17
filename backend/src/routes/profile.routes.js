import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { refreshTodayPlan } from '../services/planService.js';
import { getUserWithProfile, savePushToken, updateProfile } from '../services/userService.js';
import { profileBody, pushTokenBody } from '../validation/schemas.js';

// Today's plan is computed from these, so changing any of them refreshes it (language only affects AI text).
const PLAN_FIELDS = ['dailyExtraBudget', 'diet', 'kitchenAccess', 'weightKg', 'heightCm', 'age', 'workoutMinutes', 'workoutSpace', 'winterMode', 'symptoms', 'conditions', 'avgCycleLength', 'avgPeriodLength', 'timezone'];

export function profileRoutes() {
  const router = Router();

  router.get('/', async (req, res) => {
    res.json({ user: (await getUserWithProfile(req.userId)).response });
  });

  router.put('/', validate({ body: profileBody }), async (req, res) => {
    const user = await updateProfile(req.userId, req.valid.body);
    if (PLAN_FIELDS.some((field) => field in req.valid.body)) await refreshTodayPlan(req.userId);
    res.json({ user });
  });

  // The phone's Expo push token, used by the reminders job.
  router.put('/push-token', validate({ body: pushTokenBody }), async (req, res) => {
    await savePushToken(req.userId, req.valid.body.token);
    res.status(204).end();
  });

  return router;
}
