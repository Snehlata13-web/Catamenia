import { Router } from 'express';
import { env } from '../config/env.js';
import * as constants from '../constants.js';
import { DISHES } from '../data/dishes.js';
import { BOOSTERS, FOODS } from '../data/foods.js';

/** Static options the mobile app needs for forms and catalogue screens. */
export function metaRoutes() {
  const router = Router();

  router.get('/options', (_req, res) => {
    res.json({
      goalModes: constants.GOAL_MODES,
      conditions: constants.CONDITIONS,
      symptoms: constants.SYMPTOMS,
      diets: constants.DIETS,
      kitchenAccess: constants.KITCHEN_ACCESS,
      mealSources: constants.MEAL_SOURCES,
      workoutSpaces: constants.WORKOUT_SPACES,
      levels: constants.LEVELS,
      mealSlots: constants.MEAL_SLOTS,
      weekdays: constants.WEEKDAYS,
      cyclePhases: constants.CYCLE_PHASES,
      languages: constants.LANGUAGES,
    });
  });

  router.get('/foods', (_req, res) => {
    res.json({ foods: FOODS, boosters: Object.values(BOOSTERS) });
  });

  // Public sign-in settings, so the app only needs the API address to find the right user pool.
  router.get('/auth-config', (_req, res) => {
    res.json({
      region: env.AWS_REGION,
      clientId: env.COGNITO_CLIENT_ID,
      endpoint: env.COGNITO_ENDPOINT ?? `https://cognito-idp.${env.AWS_REGION}.amazonaws.com/`,
    });
  });

  router.get('/dishes', (_req, res) => {
    res.json({ dishes: DISHES.map(({ id, name, aliases, serving, nutrition, tags }) => ({ id, name, aliases, serving, nutrition, tags })) });
  });

  return router;
}
