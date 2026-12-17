import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { addPeriod, deletePeriod, getCycleStatus, listPeriods, updatePeriod } from '../services/cycleService.js';
import { refreshTodayPlan } from '../services/planService.js';
import { createPeriodBody, idParams, updatePeriodBody } from '../validation/schemas.js';

export function cycleRoutes() {
  const router = Router();

  router.get('/status', async (req, res) => {
    res.json({ status: await getCycleStatus(req.userId) });
  });

  router.get('/periods', async (req, res) => {
    res.json({ periods: await listPeriods(req.userId) });
  });

  router.post('/periods', validate({ body: createPeriodBody }), async (req, res) => {
    const period = await addPeriod(req.userId, req.valid.body);
    await refreshTodayPlan(req.userId);
    res.status(201).json({ period });
  });

  router.patch('/periods/:id', validate({ params: idParams, body: updatePeriodBody }), async (req, res) => {
    const period = await updatePeriod(req.userId, req.valid.params.id, req.valid.body);
    await refreshTodayPlan(req.userId);
    res.json({ period });
  });

  router.delete('/periods/:id', validate({ params: idParams }), async (req, res) => {
    await deletePeriod(req.userId, req.valid.params.id);
    await refreshTodayPlan(req.userId);
    res.status(204).end();
  });

  return router;
}
