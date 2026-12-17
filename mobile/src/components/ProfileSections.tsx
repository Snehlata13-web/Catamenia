import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import {
  DIET_OPTIONS,
  KITCHEN_OPTIONS,
  MEAL_SOURCE_OPTIONS,
  SYMPTOM_OPTIONS,
  WORKOUT_SPACE_OPTIONS,
} from '@/lib/options';
import { colors, fonts, space } from '@/lib/theme';
import type { Profile } from '@/lib/types';
import { AppText, Card, Chip, ChipGroup, ChoiceTile, Field, Segmented, Stepper, type IconName } from './ui';

export type ProfileDraft = Partial<Profile>;
export type ProfileSectionKey = 'health' | 'food' | 'budget' | 'workout' | 'cycle' | 'about';
type SectionProps = { draft: ProfileDraft; update: (changes: ProfileDraft) => void };

export const SECTION_ICON: Record<ProfileSectionKey, IconName> = {
  health: 'heart-outline',
  cycle: 'water-outline',
  food: 'leaf-outline',
  budget: 'wallet-outline',
  workout: 'body-outline',
  about: 'person-outline',
};

const BUDGET_PRESETS = [20, 40, 60, 100];
const WORKOUT_MINUTES = [15, 20, 25, 30];

function toggle(list: string[] = [], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function Label({ text }: { text: string }) {
  return <AppText variant="tiny" style={{ marginBottom: -6 }}>{text}</AppText>;
}

function TileRow<T extends string>({ options, value, onChange, color }: { options: { value: T; label: string; icon?: IconName; hint?: string }[]; value: T | undefined; onChange: (value: T) => void; color?: string }) {
  return (
    <View style={styles.tileRow}>
      {options.map((option) => (
        <ChoiceTile key={option.value} icon={option.icon ?? 'ellipse-outline'} label={option.label} hint={option.hint} selected={value === option.value} onPress={() => onChange(option.value)} color={color} />
      ))}
    </View>
  );
}

export function HealthSection({ draft, update }: SectionProps) {
  return (
    <View style={{ gap: space.xl }}>
      <AppText variant="body">Everyday signs help us tune your food, movement and rest. Pick any you notice often, or none at all.</AppText>
      <Label text="I often notice" />
      <ChipGroup options={SYMPTOM_OPTIONS} selected={draft.symptoms ?? []} onToggle={(value) => update({ symptoms: toggle(draft.symptoms, value) })} color={colors.lilac} />
    </View>
  );
}

export function CycleLengthSection({ draft, update }: SectionProps) {
  return (
    <View style={{ gap: space.lg }}>
      <Label text="cycle length" />
      <Stepper value={draft.avgCycleLength ?? 28} min={15} max={90} onChange={(avgCycleLength) => update({ avgCycleLength })} unit="days" />
      <Label text="period length" />
      <Stepper value={draft.avgPeriodLength ?? 5} min={1} max={15} onChange={(avgPeriodLength) => update({ avgPeriodLength })} unit="days" />
    </View>
  );
}

export function FoodSection({ draft, update }: SectionProps) {
  return (
    <View style={{ gap: space.lg }}>
      <Label text="I eat" />
      <TileRow options={DIET_OPTIONS} value={draft.diet} onChange={(diet) => update({ diet })} color={colors.mint} />
      <Label text="my meals come from" />
      <View style={styles.wrap}>
        {MEAL_SOURCE_OPTIONS.map((option) => (
          <Chip key={option.value} label={option.label} selected={draft.mealSource === option.value} onPress={() => update({ mealSource: option.value })} />
        ))}
      </View>
      <Label text="cooking" />
      <TileRow options={KITCHEN_OPTIONS} value={draft.kitchenAccess} onChange={(kitchenAccess) => update({ kitchenAccess })} color={colors.peachDeep} />
    </View>
  );
}

export function BudgetSection({ draft, update }: SectionProps) {
  const budget = draft.dailyExtraBudget ?? 40;
  return (
    <View style={{ gap: space.xl }}>
      <Card style={styles.budgetHero}>
        <AppText variant="tiny">extra, every day</AppText>
        <Animated.Text key={budget} entering={FadeIn.duration(250)} style={styles.budgetAmount}>₹{budget}</Animated.Text>
        <AppText variant="caption">for chana, curd, seeds & more</AppText>
      </Card>
      <Stepper value={budget} min={0} max={500} step={5} onChange={(dailyExtraBudget) => update({ dailyExtraBudget })} format={(v) => `₹${v}`} />
      <View style={styles.wrap}>
        {BUDGET_PRESETS.map((amount) => (
          <Chip key={amount} label={`₹${amount}`} selected={budget === amount} onPress={() => update({ dailyExtraBudget: amount })} />
        ))}
      </View>
    </View>
  );
}

export function WorkoutSection({ draft, update }: SectionProps) {
  const half = Math.ceil(WORKOUT_SPACE_OPTIONS.length / 2);
  return (
    <View style={{ gap: space.lg }}>
      <Label text="where" />
      <TileRow options={WORKOUT_SPACE_OPTIONS.slice(0, half)} value={draft.workoutSpace} onChange={(workoutSpace) => update({ workoutSpace })} color={colors.lilac} />
      <TileRow options={WORKOUT_SPACE_OPTIONS.slice(half)} value={draft.workoutSpace} onChange={(workoutSpace) => update({ workoutSpace })} color={colors.lilac} />
      <Label text="minutes a day" />
      <Segmented options={WORKOUT_MINUTES.map((m) => ({ value: String(m), label: `${m} min` }))} value={String(draft.workoutMinutes ?? 20)} onChange={(value) => update({ workoutMinutes: Number(value) })} />
    </View>
  );
}

function numberOrNull(text: string) {
  const value = Number(text.replace(/[^0-9.]/g, ''));
  return text.trim() === '' || Number.isNaN(value) ? null : value;
}

export function AboutSection({ draft, update }: SectionProps) {
  return (
    <View style={{ gap: space.lg }}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Field label="age" value={draft.age?.toString() ?? ''} onChangeText={(t) => update({ age: numberOrNull(t) })} keyboardType="number-pad" placeholder="24" maxLength={2} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="height cm" value={draft.heightCm?.toString() ?? ''} onChangeText={(t) => update({ heightCm: numberOrNull(t) })} keyboardType="decimal-pad" placeholder="160" maxLength={5} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="weight kg" value={draft.weightKg?.toString() ?? ''} onChangeText={(t) => update({ weightKg: numberOrNull(t) })} keyboardType="decimal-pad" placeholder="58" maxLength={5} />
        </View>
      </View>
      <AppText variant="caption">Your age, height and weight set your daily energy, protein and fibre targets, and the add-ons are chosen to reach them.</AppText>
    </View>
  );
}

/** Drops values the API would reject (e.g. half-typed numbers) before saving. */
export function cleanDraft(draft: ProfileDraft): ProfileDraft {
  const clean = { ...draft };
  if (clean.age != null && (clean.age < 10 || clean.age > 70)) delete clean.age;
  if (clean.heightCm != null && (clean.heightCm < 100 || clean.heightCm > 220)) delete clean.heightCm;
  if (clean.weightKg != null && (clean.weightKg < 25 || clean.weightKg > 250)) delete clean.weightKg;
  return clean;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tileRow: { flexDirection: 'row', gap: space.md },
  budgetHero: { alignItems: 'center', paddingVertical: space.xxl, gap: 2 },
  budgetAmount: { fontFamily: fonts.serif, fontSize: 80, lineHeight: 86, color: colors.ink, letterSpacing: -2 },
});
