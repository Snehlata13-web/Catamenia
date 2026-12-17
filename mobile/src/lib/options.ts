import type { IconName } from '@/components/ui';
import type { Level, MealSlot, MenuDayKey, Profile } from './types';

type Option<T extends string> = { value: T; label: string; hint?: string; icon?: IconName };

export const SYMPTOM_OPTIONS: Option<string>[] = [
  { value: 'irregular_periods', label: 'Irregular periods' },
  { value: 'bloating', label: 'Bloating' },
  { value: 'fatigue', label: 'Tired' },
  { value: 'acne', label: 'Acne' },
  { value: 'sugar_cravings', label: 'Cravings' },
  { value: 'cramps', label: 'Cramps' },
  { value: 'mood_swings', label: 'Mood swings' },
  { value: 'headache', label: 'Headache' },
  { value: 'hair_fall', label: 'Hair fall' },
  { value: 'facial_hair', label: 'Facial hair' },
  { value: 'weight_gain', label: 'Weight gain' },
  { value: 'low_mood', label: 'Feeling low' },
  { value: 'heavy_bleeding', label: 'Heavy flow' },
  { value: 'severe_pain', label: 'Severe pain' },
];

export const DIET_OPTIONS: Option<Profile['diet']>[] = [
  { value: 'veg', label: 'Veg', icon: 'leaf-outline' },
  { value: 'eggetarian', label: 'Egg', icon: 'egg-outline' },
  { value: 'nonveg', label: 'Non-veg', icon: 'fish-outline' },
];

export const KITCHEN_OPTIONS: Option<Profile['kitchenAccess']>[] = [
  { value: 'none', label: 'No cooking', icon: 'close-circle-outline' },
  { value: 'basic', label: 'Induction', icon: 'flame-outline' },
  { value: 'full', label: 'Kitchen', icon: 'home-outline' },
];

export const MEAL_SOURCE_OPTIONS: Option<Profile['mealSource']>[] = [
  { value: 'hostel', label: 'Hostel mess' },
  { value: 'pg', label: 'PG' },
  { value: 'home', label: 'Home food' },
  { value: 'tiffin', label: 'Tiffin' },
];

/** Menu screen eyebrow for each meal source, so home cooks don't see "mess". */
export const MENU_EYEBROW: Record<Profile['mealSource'], string> = {
  hostel: 'what your mess serves',
  pg: 'what your PG serves',
  home: 'what you eat at home',
  tiffin: 'what your tiffin brings',
};

export const WORKOUT_SPACE_OPTIONS: Option<Profile['workoutSpace']>[] = [
  { value: 'room', label: 'My room', icon: 'bed-outline' },
  { value: 'home', label: 'Home', icon: 'home-outline' },
  { value: 'terrace', label: 'Outdoors', icon: 'partly-sunny-outline' },
  { value: 'gym', label: 'Gym', icon: 'barbell-outline' },
];

export const ENERGY_OPTIONS: Option<Level>[] = [
  { value: 'low', label: 'Low', icon: 'battery-dead-outline' },
  { value: 'moderate', label: 'Okay', icon: 'battery-half-outline' },
  { value: 'high', label: 'High', icon: 'battery-full-outline' },
];

export const STRESS_OPTIONS: Option<Level>[] = [
  { value: 'low', label: 'Calm', icon: 'leaf-outline' },
  { value: 'moderate', label: 'Some', icon: 'cloud-outline' },
  { value: 'high', label: 'High', icon: 'thunderstorm-outline' },
];

export const MEAL_SLOTS: { value: MealSlot; label: string; short: string; icon: IconName }[] = [
  { value: 'breakfast', label: 'Breakfast', short: 'Morning', icon: 'cafe-outline' },
  { value: 'lunch', label: 'Lunch', short: 'Lunch', icon: 'restaurant-outline' },
  { value: 'snack', label: 'Evening snack', short: 'Snack', icon: 'nutrition-outline' },
  { value: 'dinner', label: 'Dinner', short: 'Dinner', icon: 'moon-outline' },
];

export const MENU_DAYS: { value: MenuDayKey; label: string }[] = [
  { value: 'default', label: 'Every day' },
  { value: 'mon', label: 'Mon' },
  { value: 'tue', label: 'Tue' },
  { value: 'wed', label: 'Wed' },
  { value: 'thu', label: 'Thu' },
  { value: 'fri', label: 'Fri' },
  { value: 'sat', label: 'Sat' },
  { value: 'sun', label: 'Sun' },
];

export function labelFor<T extends string>(options: Option<T>[], value: T | null | undefined) {
  return options.find((option) => option.value === value)?.label ?? '—';
}
