import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { deleteLog, getLog, listLogs, upsertLog } from '../services/logService.js';
import { refreshTodayPlan } from '../services/planService.js';
import { dailyLogBody, dateParams, dateRangeQuery } from '../validation/schemas.js';

export function logRoutes() {
  const router = Router();

  router.get('/', validate({ query: dateRangeQuery }), async (req, res) => {
    res.json({ logs: await listLogs(req.userId, req.valid.query) });
  });

  router.get('/:date', validate({ params: dateParams }), async (req, res) => {
    res.json({ log: await getLog(req.userId, req.valid.params.date) });
  });

  router.put('/:date', validate({ params: dateParams, body: dailyLogBody }), async (req, res) => {
    const log = await upsertLog(req.userId, req.valid.params.date, req.valid.body);
    // Sleep, energy and symptoms shape today's workout, sleep habit and safety notes.
    await refreshTodayPlan(req.userId);
    res.json({ log });
  });

  router.delete('/:date', validate({ params: dateParams }), async (req, res) => {
    await deleteLog(req.userId, req.valid.params.date);
    await refreshTodayPlan(req.userId);
    res.status(204).end();
  });

  return router;
}
