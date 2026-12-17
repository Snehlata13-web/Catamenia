export type CyclePhase = 'menstrual' | 'follicular' | 'ovulation' | 'luteal' | 'irregular' | 'unknown';
export type Level = 'low' | 'moderate' | 'high';
export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';
export type MenuDayKey = 'default' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type Profile = {
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  goalMode: 'prevention' | 'management';
  conditions: string[];
  symptoms: string[];
  diet: 'veg' | 'eggetarian' | 'nonveg';
  kitchenAccess: 'none' | 'basic' | 'full';
  mealSource: 'hostel' | 'pg' | 'home' | 'tiffin';
  dailyExtraBudget: number;
  workoutSpace: 'room' | 'home' | 'terrace' | 'gym';
  workoutMinutes: number;
  winterMode: boolean;
  remindersEnabled: boolean;
  avgCycleLength: number;
  avgPeriodLength: number;
  language: 'english' | 'hinglish';
  timezone: string;
};

export type User = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  onboardingComplete: boolean;
  createdAt: string;
  profile: Profile;
};

export type CycleStatus = {
  today?: string;
  phase: CyclePhase;
  dayOfCycle: number | null;
  cycleLength: number;
  periodLength: number;
  lastPeriodStart: string | null;
  nextPeriodExpected: string | null;
  daysLate: number;
  isIrregular: boolean;
  basis: 'history' | 'profile' | 'none';
};

export type PeriodEntry = {
  id: string;
  startDate: string;
  endDate: string | null;
  flow: 'light' | 'medium' | 'heavy' | null;
  notes: string | null;
};

export type DayMenu = Record<MealSlot, string>;
export type WeeklyMenu = Record<MenuDayKey, DayMenu | null>;

export type DailyLog = {
  date: string;
  sleepHours: number | null;
  bedtime: string | null;
  energy: Level | null;
  stress: Level | null;
  mood: string | null;
  symptoms: string[];
  activityMinutes: number | null;
  waterGlasses: number | null;
  notes: string | null;
};

export type MealAudit = {
  verdict: 'good' | 'okay' | 'needs_changes';
  eat: string[];
  avoid: string[];
  tweaks: string[];
};

export type NutrientKey = 'kcal' | 'protein' | 'carbs' | 'fiber' | 'fat' | 'iron' | 'calcium' | 'sugar';
export type NutritionValues = Record<NutrientKey, number>;

/** One nutrient compared with the daily target: `min` should be reached, `max` is a limit, `range` is energy. */
export type NutrientStatus = {
  key: NutrientKey;
  label: string;
  unit: 'g' | 'mg' | 'kcal';
  kind: 'min' | 'max' | 'range';
  target: number;
  value: number;
  percent: number;
  remaining: number;
  status: 'low' | 'ok' | 'high';
};

/** A healthier dish that can take another dish's place, with why it is better. */
export type DishSwap = { name: string; serving: string; nutrition: NutritionValues; reasons: string[] };

export type MealItemNutrition = { text?: string; name: string; quantity: number; serving: string | null; source: 'catalogue' | 'estimate' | 'unknown'; nutrition: NutritionValues; swaps?: DishSwap[] };
export type MealNutrition = { items: MealItemNutrition[]; totals: NutritionValues };

export type MenuNutrition = {
  meals: Record<MealSlot, MealNutrition>;
  totals: NutritionValues;
  nutrients: NutrientStatus[];
  unknownItems: string[];
  hasItems: boolean;
};

export type Dish = { id: string; name: string; aliases: string[]; serving: string; nutrition: NutritionValues; tags: string[] };

export type CatalogueItem = { id: string; name: string; serving: string; price: number; buyAs?: string; slot: MealSlot | null; why: string; adds?: Partial<NutritionValues> };

export type Exercise = { id: string; name: string; prescription: string; minutes: number; benefit: string; how?: string };

export type HealthTip = { id: string; kind: 'water' | 'sun' | 'move' | 'warmth' | 'food' | 'air'; title: string; text: string };

export type SafetyAlert = { level: 'urgent' | 'advice'; code: string; message: string };

export type PlanTask = { key: string; type: 'addon' | 'booster' | 'workout' | 'sleep' | 'meal'; label: string; done: boolean };

export type Plan = {
  id: string;
  date: string;
  phase: CyclePhase;
  dayOfCycle: number | null;
  source: 'ai' | 'rules';
  generationCount: number;
  tasks: PlanTask[];
  content: {
    insight: string;
    cycle: CycleStatus;
    menu: DayMenu;
    menuAudit: Record<MealSlot, MealAudit>;
    /** Missing on plans made before nutrition tracking existed. */
    nutrition?: { menu: NutrientStatus[]; withAddOns: NutrientStatus[]; meals: Record<MealSlot, MealNutrition>; unknownItems: string[] };
    budget: { dailyExtraBudget: number; total: number; remaining: number; boosters: CatalogueItem[]; addOns: CatalogueItem[] };
    workout: { focus: string; totalMinutes: number; exercises: Exercise[]; lowEnergyNote: string | null; spaceNote?: string | null; bonus: string };
    sleepFix: { habit: string; why: string };
    /** Missing on plans made before health tips and winter mode existed. */
    healthTips?: HealthTip[];
    winter?: boolean;
    encouragement: string;
    safetyAlerts: SafetyAlert[];
    disclaimer: string;
  };
};
