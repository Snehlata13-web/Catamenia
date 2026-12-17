import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { generateTodayPlan, getPlan, getStreak, listPlans, refreshTodayPlan, updateTask } from '../services/planService.js';
import { getTodayForUser, updateProfile } from '../services/userService.js';
import { budgetBody, dateParams, dateRangeQuery, generatePlanBody, taskParams, updateTaskBody } from '../validation/schemas.js';

export function planRoutes({ planLimiter }) {
  const router = Router();

  router.post('/today', planLimiter, validate({ body: generatePlanBody }), async (req, res) => {
    const { plan, created } = await generateTodayPlan(req.userId, req.valid.body);
    res.status(created ? 201 : 200).json({ plan });
  });

  router.get('/today', async (req, res) => {
    res.json({ plan: await getPlan(req.userId, await getTodayForUser(req.userId)) });
  });

  // Saves the new daily budget and re-plans today's add-ons for it straight away.
  router.put('/today/budget', validate({ body: budgetBody }), async (req, res) => {
    const user = await updateProfile(req.userId, req.valid.body);
    res.json({ user, plan: await refreshTodayPlan(req.userId) });
  });

  router.get('/streak', async (req, res) => {
    res.json(await getStreak(req.userId));
  });

  router.get('/', validate({ query: dateRangeQuery }), async (req, res) => {
    res.json({ plans: await listPlans(req.userId, req.valid.query) });
  });

  router.get('/:date', validate({ params: dateParams }), async (req, res) => {
    res.json({ plan: await getPlan(req.userId, req.valid.params.date) });
  });

  router.patch('/:date/tasks/:key', validate({ params: taskParams, body: updateTaskBody }), async (req, res) => {
    const { date, key } = req.valid.params;
    res.json({ plan: await updateTask(req.userId, date, key, req.valid.body.done) });
  });

  return router;
}
