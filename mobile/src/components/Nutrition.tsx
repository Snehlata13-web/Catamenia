import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { colors, fonts, space } from '@/lib/theme';
import type { NutrientKey, NutrientStatus, NutritionValues } from '@/lib/types';
import { AppText, MiniRing, Pill } from './ui';

const GOAL_KEYS: NutrientKey[] = ['protein', 'fiber', 'iron', 'calcium'];
const LIMIT_KEYS: NutrientKey[] = ['kcal', 'carbs', 'sugar', 'fat'];

const NUTRIENT_COLOR: Record<NutrientKey, string> = {
  protein: colors.primary,
  fiber: colors.mint,
  iron: colors.peachDeep,
  calcium: colors.skyDeep,
  kcal: colors.butterDeep,
  carbs: colors.lilac,
  fat: colors.butterDeep,
  sugar: colors.danger,
};

const WHY: Partial<Record<NutrientKey, string>> = {
  protein: 'which keeps blood sugar and cravings steady',
  fiber: 'which helps your body clear extra hormones',
  iron: 'which refills what your period takes',
  calcium: 'which supports bones and eases PMS',
};

const UNIT_LABEL = { g: 'g', mg: 'mg', kcal: 'kcal' } as const;

export function formatAmount(value: number, unit: NutrientStatus['unit']) {
  const rounded = value >= 100 || unit === 'kcal' ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded} ${UNIT_LABEL[unit]}`;
}

/** Short line such as "420 kcal · 12 g protein · 6 g fibre". */
export function nutritionLine(values: Partial<NutritionValues> | undefined) {
  if (!values) return '';
  const parts = [
    values.kcal ? `${Math.round(values.kcal)} kcal` : null,
    values.protein ? `${Math.round(values.protein)} g protein` : null,
    values.fiber ? `${Math.round(values.fiber)} g fibre` : null,
  ];
  return parts.filter(Boolean).join(' · ');
}

/** What an add-on brings, e.g. "+6 g protein · +5 g fibre · +2 mg iron". */
export function addsLine(adds: Partial<NutritionValues> | undefined) {
  if (!adds) return '';
  const units: Partial<Record<NutrientKey, string>> = { protein: 'g protein', fiber: 'g fibre', iron: 'mg iron', calcium: 'mg calcium' };
  return (Object.keys(units) as NutrientKey[])
    .filter((key) => (adds[key] ?? 0) >= (key === 'calcium' ? 20 : 0.5))
    .map((key) => `+${Math.round((adds[key] ?? 0) * 10) / 10} ${units[key]}`)
    .join(' · ');
}

const byKey = (list: NutrientStatus[] | undefined, key: NutrientKey) => list?.find((n) => n.key === key);

function GoalRing({ nutrient, after }: { nutrient: NutrientStatus; after?: NutrientStatus }) {
  const shown = after ?? nutrient;
  const color = NUTRIENT_COLOR[nutrient.key];
  return (
    <View style={styles.goal}>
      <MiniRing value={shown.percent / 100} color={color} size={52} stroke={3}>
        {shown.status === 'ok' ? <Ionicons name="checkmark" size={18} color={color} /> : <Text style={[styles.ringValue, { color }]}>{Math.min(999, shown.percent)}<Text style={styles.ringPercent}>%</Text></Text>}
      </MiniRing>
      <AppText variant="label" style={styles.goalLabel}>{nutrient.label}</AppText>
      <AppText variant="caption" style={styles.goalAmount} numberOfLines={1}>
        {after ? `${Math.round(nutrient.value)}→` : ''}{Math.round(shown.value)}/{shown.target}{shown.unit === 'mg' ? 'mg' : 'g'}
      </AppText>
    </View>
  );
}

/**
 * Daily nutrition in one compact block: four goals to reach as rings, then only the limits that are
 * crossed. With `after`, the rings show the day with add-ons and the caption shows the change.
 */
export function NutritionPanel({ nutrients, after, showLimits = true }: { nutrients: NutrientStatus[]; after?: NutrientStatus[]; showLimits?: boolean }) {
  const crossed = LIMIT_KEYS.map((key) => byKey(after, key) ?? byKey(nutrients, key)).filter((n): n is NutrientStatus => n?.status === 'high');
  return (
    <Animated.View entering={FadeIn.duration(300)} style={{ gap: space.md }}>
      <View style={styles.goals}>
        {GOAL_KEYS.map((key) => {
          const nutrient = byKey(nutrients, key);
          return nutrient ? <GoalRing key={key} nutrient={nutrient} after={byKey(after, key)} /> : null;
        })}
      </View>
      {showLimits && crossed.length ? (
        <View style={styles.limits}>
          {crossed.map((n) => (
            <Pill key={n.key} icon="arrow-up" label={n.kind === 'max' ? `${n.label} +${formatAmount(n.value - n.target, n.unit)}` : `${n.label} a bit high`} color={colors.danger} tone={colors.dangerSoft} />
          ))}
        </View>
      ) : null}
    </Animated.View>
  );
}

/** One gentle sentence about the biggest gap, for headers and sheets. */
export function biggestGapLine(nutrients: NutrientStatus[] | undefined) {
  const gap = nutrients?.filter((n) => n.kind === 'min' && n.status === 'low').sort((a, b) => a.percent - b.percent)[0];
  if (!gap) return 'Your plate covers today’s targets well.';
  return `Short on ${gap.label.toLowerCase()} by ${formatAmount(gap.remaining, gap.unit)}, ${WHY[gap.key] ?? 'so your add-ons focus on it'}.`;
}

const styles = StyleSheet.create({
  goals: { flexDirection: 'row', justifyContent: 'space-between' },
  goal: { alignItems: 'center', gap: 4, flex: 1 },
  goalLabel: { fontFamily: fonts.semi, fontSize: 12.5 },
  goalAmount: { fontSize: 11, marginTop: -3 },
  limits: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ringValue: { fontFamily: fonts.serif, fontSize: 16 },
  ringPercent: { fontFamily: fonts.medium, fontSize: 9 },
});
