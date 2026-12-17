import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { MEAL_SLOTS } from '@/lib/options';
import { colors, fonts, radius, space } from '@/lib/theme';
import type { CatalogueItem, MealSlot, Plan, PlanTask } from '@/lib/types';
import { useSetBudget } from '@/hooks/useData';
import { BottomSheet, SheetNote } from './BottomSheet';
import { addsLine, biggestGapLine, NutritionPanel, nutritionLine } from './Nutrition';
import { AppText, Button, Card, CheckCircle, Chip, haptic, IconButton, Pill, PressableScale, ProgressBar, type IconName } from './ui';

export type SheetKey = 'meals' | 'addons' | 'workout' | 'sleep' | 'insight';
export type ToggleTask = (key: string, done: boolean) => void;

const findTask = (tasks: PlanTask[], key: string) => tasks.find((task) => task.key === key);
const firstSentence = (text: string) => text.match(/^.*?[.!?](\s|$)/)?.[0].trim() ?? text;
const ratio = (tasks: PlanTask[]) => (tasks.length ? tasks.filter((t) => t.done).length / tasks.length : 0);

const RITUALS: Record<Exclude<SheetKey, 'insight'>, { title: string; icon: IconName; accent: string; tone: string }> = {
  meals: { title: 'Nourish', icon: 'restaurant-outline', accent: colors.peachDeep, tone: colors.peachSoft },
  addons: { title: 'Add-ons', icon: 'basket-outline', accent: colors.mint, tone: colors.mintSoft },
  workout: { title: 'Move', icon: 'body-outline', accent: colors.lilac, tone: colors.lilacSoft },
  sleep: { title: 'Rest', icon: 'moon-outline', accent: colors.skyDeep, tone: colors.skySoft },
};

/* ---------- Today tiles ---------- */

function RitualTile({ ritual, index, meta, progress, onPress }: { ritual: keyof typeof RITUALS; index: number; meta: string; progress: number; onPress: () => void }) {
  const config = RITUALS[ritual];
  const done = progress >= 1;
  return (
    <Animated.View entering={FadeInDown.delay(100 + index * 70).duration(500)} style={{ flex: 1 }}>
      <PressableScale accessibilityRole="button" accessibilityLabel={config.title} onPress={onPress} scaleTo={0.97} style={[styles.tile, { backgroundColor: config.tone }]}>
        <View style={styles.tileTop}>
          <Text style={[styles.tileNumeral, { color: config.accent }]}>{String(index + 1).padStart(2, '0')}</Text>
          {done ? (
            <View style={[styles.tileDone, { backgroundColor: config.accent }]}>
              <Ionicons name="checkmark" size={12} color={colors.white} />
            </View>
          ) : null}
        </View>
        <View style={{ gap: 6 }}>
          <AppText variant="title" italic style={styles.tileTitle}>{config.title}</AppText>
          <AppText variant="caption" color={colors.inkSoft} numberOfLines={1}>{meta}</AppText>
          <View style={styles.tileTrack}>
            <View style={[styles.tileFill, { width: `${Math.round(progress * 100)}%`, backgroundColor: config.accent }]} />
          </View>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

export function PlanTiles({ plan, onOpen }: { plan: Plan; onOpen: (sheet: SheetKey) => void }) {
  const { budget, workout, menuAudit, sleepFix } = plan.content;
  const tweaks = MEAL_SLOTS.filter((slot) => menuAudit[slot.value].verdict !== 'good').length;
  const protein = plan.content.nutrition?.withAddOns.find((n) => n.key === 'protein');
  const nourishMeta = protein ? `${Math.round(protein.value)} of ${protein.target} g protein` : tweaks ? `${tweaks} gentle ${tweaks > 1 ? 'tweaks' : 'tweak'}` : 'menu looks balanced';
  const addOnTasks = plan.tasks.filter((t) => t.type === 'addon' || t.type === 'booster');
  const lightsOff = sleepFix.habit.match(/\d{1,2}:\d{2}/)?.[0];
  const taskDone = (key: string) => (findTask(plan.tasks, key)?.done ? 1 : 0);
  return (
    <View style={{ gap: space.md }}>
      <View style={styles.tileRow}>
        <RitualTile ritual="meals" index={0} meta={nourishMeta} progress={protein ? Math.min(1, protein.value / protein.target) : 0} onPress={() => onOpen('meals')} />
        <RitualTile ritual="addons" index={1} meta={`₹${budget.total} of ₹${budget.dailyExtraBudget}`} progress={ratio(addOnTasks)} onPress={() => onOpen('addons')} />
      </View>
      <View style={styles.tileRow}>
        <RitualTile ritual="workout" index={2} meta={`${workout.totalMinutes} min · ${workout.focus.split(':')[0].toLowerCase()}`} progress={taskDone('workout')} onPress={() => onOpen('workout')} />
        <RitualTile ritual="sleep" index={3} meta={lightsOff ? `lights off by ${lightsOff}` : 'one habit tonight'} progress={taskDone('sleep')} onPress={() => onOpen('sleep')} />
      </View>
    </View>
  );
}

export function InsightStrip({ plan, onPress }: { plan: Plan; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel="Today’s insight" onPress={onPress} scaleTo={0.98}>
      <View style={styles.insight}>
        <AppText variant="title" italic numberOfLines={3} style={{ fontSize: 19, lineHeight: 25, flex: 1 }} color={colors.inkSoft}>“{firstSentence(plan.content.insight)}”</AppText>
        <Ionicons name="arrow-forward" size={16} color={colors.muted} />
      </View>
    </PressableScale>
  );
}

/* ---------- Sheets ---------- */

export const VERDICT = {
  good: { label: 'Balanced', color: colors.mint, tone: colors.mintSoft },
  okay: { label: 'Small tweak', color: colors.butterDeep, tone: colors.butterSoft },
  needs_changes: { label: 'Needs tweaks', color: colors.danger, tone: colors.dangerSoft },
} as const;

export function NumberedRow({ index, children }: { index: number; children: React.ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.delay(index * 60).duration(360)} style={styles.numbered}>
      <Text style={styles.numeral}>{String(index + 1).padStart(2, '0')}</Text>
      <View style={{ flex: 1 }}>{children}</View>
    </Animated.View>
  );
}

function MealsSheetBody({ plan }: { plan: Plan }) {
  const firstToFix = MEAL_SLOTS.find((slot) => plan.content.menuAudit[slot.value].verdict !== 'good')?.value ?? 'breakfast';
  const [slot, setSlot] = useState<MealSlot>(firstToFix);
  const audit = plan.content.menuAudit[slot];
  const verdict = VERDICT[audit.verdict];
  const nutrition = plan.content.nutrition;
  return (
    <>
      {nutrition ? (
        <View style={{ gap: space.lg, paddingBottom: space.lg, marginBottom: space.sm, borderBottomWidth: 1, borderBottomColor: colors.line }}>
          <View style={{ gap: 2 }}>
            <AppText variant="tiny">menu → with your add-ons</AppText>
            <AppText variant="title" italic style={{ fontSize: 22, lineHeight: 28 }}>{biggestGapLine(nutrition.withAddOns)}</AppText>
          </View>
          <NutritionPanel nutrients={nutrition.menu} after={nutrition.withAddOns} />
        </View>
      ) : null}
      <View style={styles.mealTabs}>
        {MEAL_SLOTS.map((meal) => {
          const selected = meal.value === slot;
          const dot = VERDICT[plan.content.menuAudit[meal.value].verdict].color;
          return (
            <PressableScale key={meal.value} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => setSlot(meal.value)} style={[styles.mealTab, selected && styles.mealTabSelected]}>
              <Ionicons name={meal.icon} size={18} color={selected ? colors.background : colors.inkSoft} />
              <Text style={[styles.mealTabText, selected && { color: colors.background }]}>{meal.short}</Text>
              <View style={[styles.mealDot, { backgroundColor: dot }]} />
            </PressableScale>
          );
        })}
      </View>
      <Animated.View key={slot} entering={FadeIn.duration(240)} style={{ gap: space.md, marginTop: space.sm }}>
        <View style={styles.rowBetween}>
          <AppText variant="body" numberOfLines={1} style={{ flex: 1 }}>{plan.content.menu[slot] || 'Menu not added'}</AppText>
          <Pill label={verdict.label} color={verdict.color} tone={verdict.tone} />
        </View>
        {nutrition?.meals[slot].items.length ? <AppText variant="caption">{nutritionLine(nutrition.meals[slot].totals)}</AppText> : null}
        {audit.eat.length + audit.avoid.length > 0 ? (
          <View style={styles.foodRow}>
            {audit.eat.map((food) => <Pill key={`eat-${food}`} label={food} icon="checkmark" color={colors.mint} tone={colors.mintSoft} />)}
            {audit.avoid.map((food) => <Pill key={`avoid-${food}`} label={food} icon="close" color={colors.danger} tone={colors.dangerSoft} />)}
          </View>
        ) : null}
        {audit.tweaks.map((tweak, index) => (
          <NumberedRow key={tweak} index={index}>
            <AppText variant="label" style={{ fontFamily: fonts.medium, lineHeight: 21 }}>{tweak}</AppText>
          </NumberedRow>
        ))}
      </Animated.View>
    </>
  );
}

function Monogram({ name, tone, color }: { name: string; tone: string; color: string }) {
  return (
    <View style={[styles.monogram, { backgroundColor: tone }]}>
      <Text style={[styles.monogramText, { color }]}>{name.charAt(0)}</Text>
    </View>
  );
}

export function AddOnRow({ item, task, onToggle }: { item: CatalogueItem; task?: PlanTask; onToggle: ToggleTask }) {
  return (
    <Animated.View layout={LinearTransition} style={[styles.listRow, task?.done && { opacity: 0.55 }]}>
      <Monogram name={item.name} tone={colors.mintSoft} color={colors.mint} />
      <View style={{ flex: 1 }}>
        <AppText variant="label" style={task?.done ? styles.struck : null} numberOfLines={2}>{item.name}</AppText>
        <AppText variant="caption" numberOfLines={2}>{item.serving}{item.slot ? ` · with ${item.slot}` : ''}</AppText>
        {addsLine(item.adds) ? <AppText variant="caption" color={colors.mint} numberOfLines={2} style={{ fontSize: 11.5 }}>{addsLine(item.adds)}</AppText> : null}
        {item.buyAs ? <AppText variant="caption" numberOfLines={1} style={{ fontSize: 11 }}>buy: {item.buyAs}</AppText> : null}
      </View>
      <AppText variant="title" style={{ fontSize: 22 }}>₹{item.price}</AppText>
      {task ? <CheckCircle done={task.done} label={item.name} color={colors.mint} onPress={() => onToggle(task.key, !task.done)} /> : null}
    </Animated.View>
  );
}

const BUDGET_PRESETS = [20, 40, 60, 100];
const BUDGET_STEP = 10;
const MAX_BUDGET = 500;
const BUDGET_SAVE_DELAY_MS = 450;

/** Budget picker that re-chooses today's add-ons a moment after the user stops changing it. */
function BudgetControl({ budget }: { budget: number }) {
  const setBudget = useSetBudget();
  const [draft, setDraft] = useState(budget);
  const { mutate } = setBudget;

  useEffect(() => {
    if (draft === budget) return;
    const timer = setTimeout(() => mutate(draft), BUDGET_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft, budget, mutate]);

  const change = (value: number) => {
    haptic();
    setDraft(Math.max(0, Math.min(MAX_BUDGET, value)));
  };

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.rowBetween}>
        <IconButton icon="remove" label="Lower budget" onPress={() => change(draft - BUDGET_STEP)} tone={colors.white} />
        <View style={{ alignItems: 'center' }}>
          <AppText variant="tiny">daily budget</AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppText style={styles.budgetValue}>₹{draft}</AppText>
            {setBudget.isPending || (draft !== budget && !setBudget.isError) ? <ActivityIndicator size="small" color={colors.mint} /> : null}
          </View>
        </View>
        <IconButton icon="add" label="Raise budget" onPress={() => change(draft + BUDGET_STEP)} tone={colors.white} />
      </View>
      <View style={styles.presetRow}>
        {BUDGET_PRESETS.map((amount) => (
          <Chip key={amount} label={`₹${amount}`} selected={draft === amount} onPress={() => change(amount)} color={colors.mint} />
        ))}
      </View>
      {setBudget.error ? <AppText variant="caption" color={colors.danger}>{setBudget.error.message}</AppText> : null}
    </View>
  );
}

function AddOnsSheetBody({ plan, onToggle }: { plan: Plan; onToggle: ToggleTask }) {
  const { budget, nutrition } = plan.content;
  const items = [...budget.boosters.map((item) => ({ item, key: `booster:${item.id}` })), ...budget.addOns.map((item) => ({ item, key: `addon:${item.id}` }))];
  return (
    <>
      <Card tone={colors.mintSoft} style={{ gap: space.lg, shadowOpacity: 0 }}>
        <BudgetControl budget={budget.dailyExtraBudget} />
        <View style={{ gap: 6 }}>
          <ProgressBar value={budget.dailyExtraBudget ? budget.total / budget.dailyExtraBudget : 0} color={colors.mint} track="rgba(255,255,255,0.8)" />
          <View style={styles.rowBetween}>
            <AppText variant="caption">₹{budget.total} planned</AppText>
            <AppText variant="caption" color={colors.mint}>₹{budget.remaining} left</AppText>
          </View>
        </View>
      </Card>
      {items.length === 0 ? <SheetNote text={budget.dailyExtraBudget ? 'Your menu covers today well. No extra spending needed.' : 'Add a small budget to fill today’s gaps with chana, curd or seeds.'} /> : null}
      {items.map(({ item, key }, index) => (
        <Animated.View key={item.id} entering={FadeInDown.delay(index * 50).duration(340)}>
          <AddOnRow item={item} task={findTask(plan.tasks, key)} onToggle={onToggle} />
        </Animated.View>
      ))}
      {nutrition ? (
        <View style={{ gap: space.md, paddingTop: space.lg }}>
          <AppText variant="tiny">your day with these add-ons</AppText>
          <NutritionPanel nutrients={nutrition.menu} after={nutrition.withAddOns} showLimits={false} />
        </View>
      ) : null}
      <SheetNote icon="bulb-outline" text="Chosen to get you as close to today’s targets as your budget allows. Prices are per serving from usual kirana pack prices; seeds are cheapest bought loose." />
    </>
  );
}

function WorkoutSheetBody({ plan }: { plan: Plan }) {
  const { workout } = plan.content;
  return (
    <>
      <Pill label={`${workout.totalMinutes} minutes`} icon="time-outline" color={colors.lilac} tone={colors.lilacSoft} />
      {workout.spaceNote ? <AppText variant="caption" color={colors.lilac}>{workout.spaceNote}</AppText> : null}
      {workout.exercises.map((exercise, index) => (
        <NumberedRow key={exercise.id} index={index}>
          <View style={styles.rowBetween}>
            <AppText variant="label" style={{ flex: 1 }}>{exercise.name}</AppText>
            <AppText variant="caption" color={colors.lilac} style={{ fontFamily: fonts.semi }}>{exercise.prescription}</AppText>
          </View>
          <AppText variant="caption">{exercise.benefit}</AppText>
        </NumberedRow>
      ))}
      <SheetNote icon="walk-outline" text={workout.lowEnergyNote ?? workout.bonus} />
    </>
  );
}

function SleepSheetBody({ plan }: { plan: Plan }) {
  return (
    <View style={styles.sleep}>
      <Ionicons name="moon" size={26} color="#E9D8A6" />
      <AppText variant="title" italic color={colors.background} style={{ fontSize: 26, lineHeight: 32 }}>{plan.content.sleepFix.habit}</AppText>
      <AppText variant="body" color="rgba(248,243,239,0.7)">{plan.content.sleepFix.why}</AppText>
    </View>
  );
}

function InsightSheetBody({ plan }: { plan: Plan }) {
  return (
    <>
      <AppText variant="title" italic style={{ fontSize: 26, lineHeight: 33 }}>{plan.content.insight}</AppText>
      <View style={styles.divider} />
      <AppText variant="body" color={colors.primaryDeep} style={{ fontFamily: fonts.medium }}>{plan.content.encouragement}</AppText>
      <Pill label={plan.source === 'ai' ? 'Written by your AI coach' : 'From your coach’s guidelines'} icon="sparkles-outline" />
      <SheetNote icon="medkit-outline" text={plan.content.disclaimer} />
    </>
  );
}

const SHEETS: Record<SheetKey, { eyebrow: string; title: string; icon: IconName; accent: string; tone: string }> = {
  meals: { eyebrow: 'nourish', title: 'Kya khayein', ...pick('meals') },
  addons: { eyebrow: 'within your budget', title: 'Add-ons', ...pick('addons') },
  workout: { eyebrow: 'move', title: 'Today’s flow', ...pick('workout') },
  sleep: { eyebrow: 'rest', title: 'Tonight', ...pick('sleep') },
  insight: { eyebrow: 'today’s note', title: 'For your body', icon: 'sparkles-outline', accent: colors.primary, tone: colors.primarySoft },
};

function pick(key: keyof typeof RITUALS) {
  const { icon, accent, tone } = RITUALS[key];
  return { icon, accent, tone };
}

/** `sheet` stays set while closing so the content doesn't change during the exit animation. */
export function PlanSheet({ sheet: active, open, plan, onClose, onToggle }: { sheet: SheetKey; open: boolean; plan: Plan; onClose: () => void; onToggle: ToggleTask }) {
  const config = SHEETS[active];
  const taskKey = active === 'workout' || active === 'sleep' ? active : null;
  const task = taskKey ? findTask(plan.tasks, taskKey) : undefined;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      eyebrow={config.eyebrow}
      title={config.title}
      icon={config.icon}
      accent={config.accent}
      tone={config.tone}
      footer={
        task ? (
          <Button
            title={task.done ? 'Done for today' : active === 'workout' ? 'Mark as done' : 'I’ll do this tonight'}
            icon={task.done ? 'checkmark-circle' : 'checkmark'}
            variant={task.done ? 'soft' : 'primary'}
            onPress={() => onToggle(task.key, !task.done)}
          />
        ) : undefined
      }
    >
      {active === 'meals' ? <MealsSheetBody plan={plan} /> : null}
      {active === 'addons' ? <AddOnsSheetBody plan={plan} onToggle={onToggle} /> : null}
      {active === 'workout' ? <WorkoutSheetBody plan={plan} /> : null}
      {active === 'sleep' ? <SleepSheetBody plan={plan} /> : null}
      {active === 'insight' ? <InsightSheetBody plan={plan} /> : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  tileRow: { flexDirection: 'row', gap: space.md },
  insight: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xs, borderLeftWidth: 2, borderLeftColor: colors.primarySoft, paddingLeft: space.md },
  tile: { height: 128, borderRadius: radius.lg, padding: space.lg, justifyContent: 'space-between', borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tileNumeral: { fontFamily: fonts.serifItalic, fontSize: 20 },
  tileDone: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontSize: 25, lineHeight: 28 },
  tileTrack: { height: 3, borderRadius: 2, backgroundColor: 'rgba(43,34,48,0.08)', overflow: 'hidden', marginTop: 4 },
  tileFill: { height: 3, borderRadius: 2 },
  mealTabs: { flexDirection: 'row', gap: 6 },
  mealTab: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: space.md, borderRadius: radius.md, backgroundColor: colors.surface },
  mealTabSelected: { backgroundColor: colors.ink },
  mealTabText: { fontFamily: fonts.semi, fontSize: 11.5, color: colors.inkSoft },
  mealDot: { width: 5, height: 5, borderRadius: 3 },
  foodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  numbered: { flexDirection: 'row', gap: space.lg, alignItems: 'flex-start', paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.line },
  numeral: { fontFamily: fonts.serifItalic, fontSize: 22, lineHeight: 24, color: colors.muted, width: 28 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.line },
  monogram: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  monogramText: { fontFamily: fonts.serifItalic, fontSize: 22 },
  struck: { textDecorationLine: 'line-through', color: colors.muted },
  budgetValue: { fontFamily: fonts.serif, fontSize: 44, lineHeight: 48, color: colors.ink },
  presetRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  sleep: { backgroundColor: colors.night, borderRadius: radius.lg, padding: space.xl, gap: space.md },
  divider: { height: 1, backgroundColor: colors.line },
});
