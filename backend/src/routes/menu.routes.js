import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { refreshTodayPlan } from '../services/planService.js';
import { analyzeDayMenu, getMenuForDate, getWeeklyMenu, saveWeeklyMenu } from '../services/menuService.js';
import { createScanUpload, scanMenuPhoto } from '../services/menuScan.js';
import { getTodayForUser, getUserWithProfile } from '../services/userService.js';
import { analyzeMenuBody, menuBody, scanMenuBody, scanUploadBody } from '../validation/schemas.js';

export function menuRoutes({ analyzeLimiter, scanLimiter }) {
  const router = Router();

  router.get('/', async (req, res) => {
    res.json({ menu: await getWeeklyMenu(req.userId) });
  });

  router.put('/', validate({ body: menuBody }), async (req, res) => {
    const menu = await saveWeeklyMenu(req.userId, req.valid.body);
    await refreshTodayPlan(req.userId);
    res.json({ menu });
  });

  router.get('/today', async (req, res) => {
    const today = await getTodayForUser(req.userId);
    res.json({ date: today, ...(await getMenuForDate(req.userId, today)) });
  });

  router.post('/analyze', analyzeLimiter, validate({ body: analyzeMenuBody }), async (req, res) => {
    const { profile } = await getUserWithProfile(req.userId);
    res.json({ nutrition: await analyzeDayMenu(req.valid.body.menu, profile) });
  });

  // Menu photo: the app uploads it to S3 with this URL, then asks for it to be read. Nothing is saved
  // until she reviews the draft and saves the menu.
  router.post('/scan/upload-url', scanLimiter, validate({ body: scanUploadBody }), async (req, res) => {
    res.json(await createScanUpload(req.userId, req.valid.body.contentType));
  });

  router.post('/scan', scanLimiter, validate({ body: scanMenuBody }), async (req, res) => {
    res.json(await scanMenuPhoto(req.userId, req.valid.body.key, await getTodayForUser(req.userId), req.valid.body.day));
  });

  return router;
}
