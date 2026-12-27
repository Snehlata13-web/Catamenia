import { z } from 'zod';
import {
  CONDITIONS,
  DIETS,
  GOAL_MODES,
  KITCHEN_ACCESS,
  LANGUAGES,
  LEVELS,
  MEAL_SLOTS,
  MEAL_SOURCES,
  SYMPTOMS,
  WEEKDAYS,
  WORKOUT_SPACES,
} from '../constants.js';
import { isValidDateKey } from '../utils/dates.js';

const uniqueList = (values) => z.array(z.enum(values)).max(values.length).transform((list) => [...new Set(list)]);

export const dateKey = z.string().refine(isValidDateKey, 'Must be a valid date in YYYY-MM-DD format');

const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Must be a time in HH:mm (24-hour) format');

const timezone = z.string().refine((tz) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}, 'Must be a valid IANA timezone such as Asia/Kolkata');

export const profileBody = z
  .object({
    name: z.string().trim().min(1).max(80),
    age: z.number().int().min(10).max(70).nullable(),
    heightCm: z.number().min(100).max(220).nullable(),
    weightKg: z.number().min(25).max(250).nullable(),
    goalMode: z.enum(GOAL_MODES),
    conditions: uniqueList(CONDITIONS),
    symptoms: uniqueList(SYMPTOMS),
    diet: z.enum(DIETS),
    kitchenAccess: z.enum(KITCHEN_ACCESS),
    mealSource: z.enum(MEAL_SOURCES),
    dailyExtraBudget: z.number().int().min(0).max(2000),
    workoutSpace: z.enum(WORKOUT_SPACES),
    workoutMinutes: z.number().int().min(10).max(60),
    winterMode: z.boolean(),
    remindersEnabled: z.boolean(),
    avgCycleLength: z.number().int().min(15).max(90),
    avgPeriodLength: z.number().int().min(1).max(15),
    language: z.enum(LANGUAGES),
    timezone,
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update');

const periodFields = {
  startDate: dateKey,
  endDate: dateKey.nullable(),
  flow: z.enum(['light', 'medium', 'heavy']).nullable(),
  notes: z.string().trim().max(500).nullable(),
};

export const createPeriodBody = z.object(periodFields).partial().required({ startDate: true });
export const updatePeriodBody = z
  .object(periodFields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update');

export const dailyLogBody = z.object({
  sleepHours: z.number().min(0).max(16).nullable().optional(),
  bedtime: timeOfDay.nullable().optional(),
  energy: z.enum(LEVELS).nullable().optional(),
  stress: z.enum(LEVELS).nullable().optional(),
  mood: z.string().trim().max(200).nullable().optional(),
  symptoms: uniqueList(SYMPTOMS).optional(),
  activityMinutes: z.number().int().min(0).max(600).nullable().optional(),
  activityNote: z.string().trim().max(200).nullable().optional(),
  mealsEaten: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  waterGlasses: z.number().int().min(0).max(30).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const dayMenu = z.object(
  Object.fromEntries(MEAL_SLOTS.map((slot) => [slot, z.string().trim().max(300).default('')])),
);

export const menuBody = z
  .object(Object.fromEntries(['default', ...WEEKDAYS].map((day) => [day, dayMenu.optional()])))
  .refine((body) => Object.values(body).some(Boolean), 'Provide at least one day of menu');

export const analyzeMenuBody = z.object({ menu: dayMenu });

export const budgetBody = z.object({ dailyExtraBudget: z.number().int().min(0).max(2000) });

export const generatePlanBody = z
  .object({
    regenerate: z.boolean().default(false),
    menu: dayMenu.optional(),
  })
  .default({ regenerate: false });

export const updateTaskBody = z.object({ done: z.boolean() });

export const dateParams = z.object({ date: dateKey });
export const idParams = z.object({ id: z.uuid() });
export const taskParams = z.object({ date: dateKey, key: z.string().min(1).max(80) });

export const dateRangeQuery = z
  .object({ from: dateKey.optional(), to: dateKey.optional() })
  .refine((q) => !q.from || !q.to || q.from <= q.to, '"from" must be on or before "to"');

export const scanUploadBody = z.object({ contentType: z.enum(['image/jpeg', 'image/png']) });
export const scanMenuBody = z.object({
  key: z.string().min(1).max(200),
  day: z.enum(['default', ...WEEKDAYS]).optional(),
});

// Expo push tokens look like ExponentPushToken[xxxxxxxx].
export const pushTokenBody = z.object({ token: z.string().regex(/^Expo(nent)?PushToken\[[\w-]+\]$/, 'Not an Expo push token') });
