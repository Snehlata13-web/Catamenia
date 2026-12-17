import type { CatalogueItem, MealSlot, Plan, PlanTask } from './types';

export type DayStepKind = 'morning' | 'meal' | 'move' | 'rest';

export type DayStep = {
  key: string;
  kind: DayStepKind;
  slot?: MealSlot;
  time: string;
  /** Minutes after midnight, used to find what is up next. */
  minute: number;
  title: string;
  /** One-word label for compact step strips. */
  short: string;
  subtitle: string;
  items: { item: CatalogueItem; task?: PlanTask }[];
  tasks: PlanTask[];
};

const MEAL_TIMES: Record<MealSlot, { time: string; minute: number; title: string; short: string }> = {
  breakfast: { time: '8:30 am', minute: 8 * 60 + 30, title: 'Breakfast', short: 'Bfast' },
  lunch: { time: '1:30 pm', minute: 13 * 60 + 30, title: 'Lunch', short: 'Lunch' },
  snack: { time: '5:00 pm', minute: 17 * 60, title: 'Evening snack', short: 'Snack' },
  dinner: { time: '8:30 pm', minute: 20 * 60 + 30, title: 'Dinner', short: 'Dinner' },
};
const MORNING = { time: '7:00 am', minute: 7 * 60 };
const MOVE = { time: '6:00 pm', minute: 18 * 60 };
const DEFAULT_LIGHTS_OFF = { time: '10:30 pm', minute: 22 * 60 + 30 };

// Boosters have no meal of their own: cinnamon water is a morning drink, spearmint tea an evening one,
// and seeds are sprinkled on breakfast.
const BOOSTER_SLOT: Record<string, MealSlot | 'morning'> = { cinnamon_water: 'morning', spearmint_tea: 'snack' };

function lightsOff(habit: string) {
  const match = habit.match(/(\d{1,2}):(\d{2})/);
  if (!match) return DEFAULT_LIGHTS_OFF;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const minute = (hours < 5 ? hours + 24 : hours) * 60 + minutes;
  const display = `${hours % 12 || 12}:${match[2]} ${hours >= 12 && hours < 24 ? 'pm' : 'am'}`;
  return { time: display, minute };
}

const findTask = (tasks: PlanTask[], key: string) => tasks.find((task) => task.key === key);

/** Today's plan as a timeline from waking up to lights off, with each add-on placed at its meal. */
export function buildDaySteps(plan: Plan): DayStep[] {
  const { budget, workout, sleepFix } = plan.content;
  const placed = [
    ...budget.boosters.map((item) => ({ item, key: `booster:${item.id}`, slot: BOOSTER_SLOT[item.id] ?? 'breakfast' })),
    ...budget.addOns.map((item) => ({ item, key: `addon:${item.id}`, slot: item.slot ?? 'snack' })),
  ].map((entry) => ({ ...entry, task: findTask(plan.tasks, entry.key) }));
  const itemsAt = (slot: MealSlot | 'morning') => placed.filter((entry) => entry.slot === slot).map(({ item, task }) => ({ item, task }));
  const tasksOf = (items: { task?: PlanTask }[]) => items.flatMap(({ task }) => (task ? [task] : []));

  const morningItems = itemsAt('morning');
  const steps: DayStep[] = [
    { key: 'morning', kind: 'morning', ...MORNING, title: 'Wake up', short: 'Wake', subtitle: 'A glass of warm water before chai', items: morningItems, tasks: tasksOf(morningItems) },
  ];
  for (const slot of ['breakfast', 'lunch', 'snack', 'dinner'] as MealSlot[]) {
    const items = itemsAt(slot);
    steps.push({ key: slot, kind: 'meal', slot, ...MEAL_TIMES[slot], subtitle: plan.content.menu[slot] || 'Menu not added', items, tasks: tasksOf(items) });
    if (slot === 'snack') {
      const task = findTask(plan.tasks, 'workout');
      steps.push({ key: 'move', kind: 'move', ...MOVE, title: 'Move', short: 'Move', subtitle: `${workout.totalMinutes} min · ${workout.focus}`, items: [], tasks: task ? [task] : [] });
    }
  }
  const sleepTask = findTask(plan.tasks, 'sleep');
  steps.push({ key: 'rest', kind: 'rest', ...lightsOff(sleepFix.habit), title: 'Wind down', short: 'Sleep', subtitle: sleepFix.habit, items: [], tasks: sleepTask ? [sleepTask] : [] });
  return steps;
}

/** A step is done once it has tasks and all of them are ticked; a step with nothing to tick is never done. */
export const isStepDone = (step: DayStep) => step.tasks.length > 0 && step.tasks.every((task) => task.done);

/**
 * The next step by the clock, skipping only steps that are fully ticked. Whether a meal has add-ons
 * does not matter, so changing the add-ons (e.g. winter mode) never moves it.
 */
export function upNextStep(steps: DayStep[], now = new Date()) {
  const minute = now.getHours() * 60 + now.getMinutes();
  const upcoming = steps.filter((step) => step.minute + 60 >= minute);
  return upcoming.find((step) => !isStepDone(step)) ?? upcoming[0] ?? steps[steps.length - 1];
}
