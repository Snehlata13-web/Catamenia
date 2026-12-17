import { randomUUID } from 'node:crypto';
import { GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { DISCLAIMER } from '../constants.js';
import { env } from '../config/env.js';
import { getDb, queryItems, TABLE, userKey } from '../db/index.js';
import { addDays, toDateKey } from '../utils/dates.js';
import { HttpError, notFound } from '../utils/httpError.js';
import { selectAddOns } from './budgetEngine.js';
import { writeAiCoaching } from './coach/coachAgent.js';
import { writeRuleBasedCoaching } from './coach/ruleBasedCoach.js';
import { getCycleStatusFor } from './cycleService.js';
import { findRecentLog } from './logService.js';
import { analyzeMenu } from './menuAnalysis.js';
import { analyzeDayMenu, getMenuForDate } from './menuService.js';
import { chooseHealthTips } from './healthTips.js';
import { checkSafety } from './safetyChecks.js';
import { chooseSleepFix } from './sleepCoach.js';
import { getUserWithProfile } from './userService.js';
import { planWorkout } from './workoutPlanner.js';

const STREAK_LOOKBACK_DAYS = 120;
const DAY_COMPLETE_RATIO = 0.5;
const DEFAULT_HISTORY_DAYS = 30;
const ADD_ON_TASK_TYPES = ['addon', 'booster'];
const PLAN_PREFIX = 'PLAN#';

function groupBySlot(items) {
  return Object.groupBy(items, (item) => item.slot);
}

function toCatalogueItem({ id, name, serving, price, buyAs, slot, why, adds }) {
  return { id, name, serving, price, buyAs, slot, why, adds };
}

function addOnTasks(budget) {
  return [
    ...budget.boosters.map((item) => ({ key: `booster:${item.id}`, type: 'booster', label: `${item.name} (${item.serving})` })),
    ...budget.addOns.map((item) => ({ key: `addon:${item.id}`, type: 'addon', label: `${item.name} (${item.serving}) with ${item.slot}` })),
  ];
}

function buildTasks({ budget, workout, sleepFix }) {
  return [
    ...addOnTasks(budget),
    { key: 'workout', type: 'workout', label: `${workout.totalMinutes}-minute workout: ${workout.focus}` },
    { key: 'sleep', type: 'sleep', label: sleepFix.habit },
  ];
}

function budgetContent(budget) {
  return {
    dailyExtraBudget: budget.budget,
    total: budget.total,
    remaining: budget.remaining,
    boosters: budget.boosters.map(toCatalogueItem),
    addOns: budget.addOns.map(toCatalogueItem),
  };
}

function nutritionContent(nutrition, budget) {
  const meals = Object.fromEntries(
    Object.entries(nutrition.meals).map(([slot, meal]) => [
      slot,
      { totals: meal.totals, items: meal.items.map(({ name, quantity, serving, source, nutrition: values, swaps }) => ({ name, quantity, serving, source, nutrition: values, swaps })) },
    ]),
  );
  return { menu: nutrition.nutrients, withAddOns: budget.nutrientsAfter, meals, unknownItems: nutrition.unknownItems };
}

function chooseAddOns({ profile, nutrition, phase, symptoms, keep, closedSlots }) {
  return selectAddOns({
    budget: profile.dailyExtraBudget,
    diet: profile.diet,
    kitchenAccess: profile.kitchenAccess,
    nutrition,
    phase,
    conditions: profile.conditions,
    symptoms,
    winter: profile.winterMode,
    keep,
    closedSlots,
  });
}

const nutritionSummary = (nutrients) => nutrients.map(({ label, unit, kind, target, value, status }) => ({ nutrient: label, value, target, unit, kind, status }));

/** Only non-identifying, plan-relevant data is sent to the AI (no name or email). */
function buildAiContext({ profile, cycleStatus, log, menu, nutrition, symptoms, budget, workout, sleepFix, safetyAlerts }) {
  return {
    language: profile.language,
    symptoms,
    age: profile.age,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    diet: profile.diet,
    mealSource: profile.mealSource,
    winterMode: profile.winterMode,
    cycle: {
      phase: cycleStatus.phase,
      dayOfCycle: cycleStatus.dayOfCycle,
      isIrregular: cycleStatus.isIrregular,
      daysLate: cycleStatus.daysLate,
    },
    yesterday: log && {
      sleepHours: log.sleepHours,
      bedtime: log.bedtime,
      energy: log.energy,
      stress: log.stress,
      mood: log.mood,
      activityMinutes: log.activityMinutes,
      mealsEaten: log.mealsEaten,
    },
    todayMenu: menu,
    nutrition: { menuOnly: nutritionSummary(nutrition.nutrients), withAddOns: nutritionSummary(budget.nutrientsAfter) },
    chosenAddOns: budget.addOns.map(({ name, serving, slot, why }) => ({ name, serving, meal: slot, why })),
    hormoneBoosters: budget.boosters.map(({ name, serving }) => ({ name, serving })),
    workoutFocus: workout.focus,
    sleepFixTonight: sleepFix.habit,
    safetyAlerts: safetyAlerts.map((alert) => alert.message),
  };
}

async function writeCoaching({ aiContext, ruleInputs }) {
  if (env.AI_ENABLED) {
    try {
      const { coaching, model } = await writeAiCoaching(aiContext);
      return { coaching, source: 'ai', model };
    } catch (error) {
      console.warn(`AI coaching failed, using rule-based coaching instead: ${error.message}`);
    }
  }
  return { coaching: writeRuleBasedCoaching(ruleInputs), source: 'rules', model: null };
}

/** Everything in a plan that is computed rather than written: cycle, nutrition, add-ons, workout, sleep and safety. */
async function computePlanParts({ userId, profile, today, menuOverride, keepAddOns = [], closedSlots = [] }) {
  const [cycleStatus, log, savedMenu] = await Promise.all([
    getCycleStatusFor({ userId, profile, today }),
    findRecentLog(userId, today),
    getMenuForDate(userId, today),
  ]);
  const menu = menuOverride ?? savedMenu.menu;
  const symptoms = [...new Set([...profile.symptoms, ...(log?.symptoms ?? [])])];
  const menuAnalysis = analyzeMenu(menu);
  const nutrition = await analyzeDayMenu(menu, profile);
  const budget = chooseAddOns({ profile, nutrition, phase: cycleStatus.phase, symptoms, keep: keepAddOns, closedSlots });
  const workout = planWorkout({
    phase: cycleStatus.phase,
    minutes: profile.workoutMinutes,
    energy: log?.energy,
    stress: log?.stress,
    space: profile.workoutSpace,
    winter: profile.winterMode,
  });
  const sleepFix = chooseSleepFix({ log, eveningCaffeine: menuAnalysis.eveningCaffeine });
  const safetyAlerts = checkSafety({ cycleStatus, symptoms });
  const healthTips = chooseHealthTips({ phase: cycleStatus.phase, symptoms, winter: profile.winterMode });
  const ruleInputs = {
    cycleStatus,
    log,
    menuAnalysis,
    nutrition: budget.nutrientsAfter,
    addOnsBySlot: groupBySlot(budget.addOns),
    planDate: today,
  };
  return { cycleStatus, log, menu, menuSource: menuOverride ? 'override' : savedMenu.day, symptoms, nutrition, budget, workout, sleepFix, healthTips, safetyAlerts, ruleInputs, winter: profile.winterMode };
}

function planContent(parts, coaching) {
  return {
    insight: coaching.insight,
    cycle: parts.cycleStatus,
    menu: parts.menu,
    menuAudit: coaching.menuAudit,
    nutrition: nutritionContent(parts.nutrition, parts.budget),
    budget: budgetContent(parts.budget),
    workout: parts.workout,
    sleepFix: parts.sleepFix,
    healthTips: parts.healthTips,
    winter: parts.winter,
    encouragement: coaching.encouragement,
    safetyAlerts: parts.safetyAlerts,
    disclaimer: DISCLAIMER,
  };
}

function planInputs(parts, aiModel) {
  return { aiModel, logDate: parts.log?.date ?? null, menuSource: parts.menuSource, symptoms: parts.symptoms };
}

async function buildPlan({ userId, profile, today, menuOverride }) {
  const parts = await computePlanParts({ userId, profile, today, menuOverride });
  const { coaching, source, model } = await writeCoaching({
    aiContext: buildAiContext({ profile, ...parts }),
    ruleInputs: parts.ruleInputs,
  });
  return {
    phase: parts.cycleStatus.phase,
    dayOfCycle: parts.cycleStatus.dayOfCycle,
    source,
    inputs: planInputs(parts, model),
    content: planContent(parts, coaching),
    tasks: buildTasks(parts),
  };
}

const planKey = (userId, date) => ({ pk: userKey(userId), sk: `${PLAN_PREFIX}${date}` });

async function findPlanRow(userId, date) {
  const { Item: plan } = await getDb().send(new GetCommand({ TableName: TABLE(), Key: planKey(userId, date) }));
  return plan ?? null;
}

function toPlanResponse(plan) {
  return {
    id: plan.id,
    date: plan.planDate,
    phase: plan.phase,
    dayOfCycle: plan.dayOfCycle,
    source: plan.source,
    content: plan.content,
    tasks: plan.tasks.map(({ key, type, label, done }) => ({ key, type, label, done })).sort((a, b) => a.key.localeCompare(b.key)),
    generationCount: plan.generationCount,
    createdAt: plan.createdAt,
    updatedAt: plan.updatedAt,
  };
}

async function putPlan(userId, plan) {
  await getDb().send(new PutCommand({ TableName: TABLE(), Item: { ...planKey(userId, plan.planDate), ...plan } }));
  return plan;
}

/** A regenerated plan has new tasks, so earlier ticks are reset. */
async function savePlan(userId, date, existing, { tasks, ...planFields }) {
  const now = new Date().toISOString();
  return putPlan(userId, {
    ...planFields,
    id: existing?.id ?? randomUUID(),
    planDate: date,
    tasks: tasks.map((task) => ({ ...task, done: false, doneAt: null })),
    generationCount: (existing?.generationCount ?? 0) + 1,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  });
}

/**
 * Returns today's plan, creating it on first request. Regenerating (or sending a menu override)
 * rebuilds it, limited per day because each generation may call the AI.
 */
export async function generateTodayPlan(userId, { regenerate = false, menu: menuOverride } = {}) {
  const { profile } = await getUserWithProfile(userId);
  const today = toDateKey(new Date(), profile.timezone);
  const existing = await findPlanRow(userId, today);

  const shouldRebuild = !existing || regenerate || Boolean(menuOverride);
  if (!shouldRebuild) return { plan: toPlanResponse(existing), created: false };
  if (existing && existing.generationCount >= env.PLAN_GENERATIONS_PER_DAY) {
    throw new HttpError(429, `You can regenerate today's plan up to ${env.PLAN_GENERATIONS_PER_DAY} times a day`);
  }

  const built = await buildPlan({ userId, profile, today, menuOverride });
  const saved = await savePlan(userId, today, existing, built);
  return { plan: toPlanResponse(saved), created: !existing };
}

/**
 * Brings today's plan in line with a change the user just made (budget, diet, workout time or place,
 * symptoms, menu, period dates) without an AI call, so it never uses up a regeneration. Ticks are kept
 * for tasks that are still in the plan. Written coaching is kept unless what it describes changed: a new
 * menu gets a fresh menu audit and a new cycle phase a fresh insight, from the rule-based coach.
 */
export async function refreshTodayPlan(userId) {
  const { profile } = await getUserWithProfile(userId);
  const today = toDateKey(new Date(), profile.timezone);
  const plan = await findPlanRow(userId, today);
  if (!plan) return null;

  const menuOverride = plan.inputs.menuSource === 'override' ? plan.content.menu : undefined;
  const previous = plan.tasks;
  // Ticked add-ons are already eaten or bought, so they stay and the rest of the budget is planned around them.
  // A meal whose add-ons are all ticked is finished, so it gets no new ones.
  const slotOf = new Map(plan.content.budget.addOns.map((item) => [item.id, item.slot]));
  const previousAddOns = previous
    .filter((task) => ADD_ON_TASK_TYPES.includes(task.type))
    .map((task) => {
      const id = task.key.split(':')[1];
      return { id, slot: slotOf.get(id) ?? null, done: task.done };
    });
  const keepAddOns = previousAddOns.filter((addOn) => addOn.done).map(({ id, slot }) => ({ id, slot }));
  const closedSlots = [...new Set(previousAddOns.map((addOn) => addOn.slot))].filter((slot) => slot && previousAddOns.every((addOn) => addOn.slot !== slot || addOn.done));
  const parts = await computePlanParts({ userId, profile, today, menuOverride, keepAddOns, closedSlots });
  const menuChanged = JSON.stringify(parts.menu) !== JSON.stringify(plan.content.menu);
  const phaseChanged = parts.cycleStatus.phase !== plan.phase;
  const coaching = { insight: plan.content.insight, menuAudit: plan.content.menuAudit, encouragement: plan.content.encouragement };
  if (menuChanged || phaseChanged) {
    const rules = writeRuleBasedCoaching(parts.ruleInputs);
    if (menuChanged) coaching.menuAudit = rules.menuAudit;
    if (phaseChanged) coaching.insight = rules.insight;
  }
  const source = menuChanged || phaseChanged ? 'rules' : plan.source;

  const wasDone = new Map(previous.map((task) => [task.key, task]));
  const saved = await putPlan(userId, {
    ...plan,
    phase: parts.cycleStatus.phase,
    dayOfCycle: parts.cycleStatus.dayOfCycle,
    source,
    inputs: planInputs(parts, plan.inputs.aiModel),
    content: planContent(parts, coaching),
    tasks: buildTasks(parts).map((task) => ({ ...task, done: wasDone.get(task.key)?.done ?? false, doneAt: wasDone.get(task.key)?.doneAt ?? null })),
    updatedAt: new Date().toISOString(),
  });
  return toPlanResponse(saved);
}

export async function getPlan(userId, date) {
  const plan = await findPlanRow(userId, date);
  if (!plan) throw notFound('No plan for this date');
  return toPlanResponse(plan);
}

/** Ticks one task in place; the condition makes sure a plan refreshed meanwhile is not overwritten. */
export async function updateTask(userId, date, key, done) {
  const plan = await findPlanRow(userId, date);
  if (!plan) throw notFound('No plan for this date');
  const index = plan.tasks.findIndex((task) => task.key === key);
  if (index === -1) throw notFound('Task not found in this plan');
  const { Attributes: updated } = await getDb().send(
    new UpdateCommand({
      TableName: TABLE(),
      Key: planKey(userId, date),
      UpdateExpression: `SET tasks[${index}].done = :done, tasks[${index}].doneAt = :at`,
      ConditionExpression: `tasks[${index}].#key = :key`,
      ExpressionAttributeNames: { '#key': 'key' },
      ExpressionAttributeValues: { ':done': done, ':at': done ? new Date().toISOString() : null, ':key': key },
      ReturnValues: 'ALL_NEW',
    }),
  );
  return toPlanResponse(updated);
}

async function planCompletionByDate(userId, from, to) {
  const plans = await queryItems(userKey(userId), {
    from: `${PLAN_PREFIX}${from}`,
    to: `${PLAN_PREFIX}${to}`,
    descending: true,
    projection: 'planDate, phase, tasks',
  });
  return plans.map(({ planDate, phase, tasks }) => ({ date: planDate, phase, total: tasks.length, done: tasks.filter((task) => task.done).length }));
}

export async function listPlans(userId, { from, to }) {
  const { profile } = await getUserWithProfile(userId);
  const end = to ?? toDateKey(new Date(), profile.timezone);
  const start = from ?? addDays(end, -(DEFAULT_HISTORY_DAYS - 1));
  return planCompletionByDate(userId, start, end);
}

function isDayComplete(day) {
  return day.total > 0 && day.done / day.total >= DAY_COMPLETE_RATIO;
}

/** Consecutive days with at least half the plan done. Today only counts once it is complete. */
export async function getStreak(userId) {
  const { profile } = await getUserWithProfile(userId);
  const today = toDateKey(new Date(), profile.timezone);
  const days = await planCompletionByDate(userId, addDays(today, -STREAK_LOOKBACK_DAYS), today);
  const completeDates = new Set(days.filter(isDayComplete).map((day) => day.date));

  let cursor = completeDates.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (completeDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return { streak, todayComplete: completeDates.has(today) };
}
