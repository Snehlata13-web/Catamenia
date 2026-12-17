import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { isStepDone, type DayStep } from '@/lib/dayPlan';
import { colors, fonts, radius, space } from '@/lib/theme';
import type { MealItemNutrition, Plan } from '@/lib/types';
import { nutritionLine } from './Nutrition';
import { AddOnRow, NumberedRow, VERDICT, type ToggleTask } from './PlanTiles';
import { SwapList } from './Swaps';
import { AppText, Button, Pill, type IconName } from './ui';

const STEP_STYLE: Record<string, { icon: IconName; color: string; tone: string }> = {
  morning: { icon: 'sunny-outline', color: colors.butterDeep, tone: colors.butterSoft },
  breakfast: { icon: 'cafe-outline', color: colors.butterDeep, tone: colors.butterSoft },
  lunch: { icon: 'restaurant-outline', color: colors.peachDeep, tone: colors.peachSoft },
  snack: { icon: 'nutrition-outline', color: colors.mint, tone: colors.mintSoft },
  move: { icon: 'body-outline', color: colors.lilac, tone: colors.lilacSoft },
  dinner: { icon: 'moon-outline', color: colors.lilac, tone: colors.lilacSoft },
  rest: { icon: 'bed-outline', color: colors.skyDeep, tone: colors.skySoft },
};

function SubLabel({ text }: { text: string }) {
  return <AppText variant="tiny" style={{ marginTop: space.sm }}>{text}</AppText>;
}

function MenuDish({ item, open, onToggle }: { item: MealItemNutrition; open: boolean; onToggle: () => void }) {
  const swaps = item.swaps ?? [];
  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.dish}>
        <View style={{ flex: 1 }}>
          <Text style={styles.dishName}>{item.quantity > 1 ? `${item.quantity}× ` : ''}{item.name}</Text>
          <Text style={styles.dishCaption}>{item.source === 'unknown' ? 'not counted yet' : nutritionLine(item.nutrition)}</Text>
        </View>
        {swaps.length ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Alternatives to ${item.name}`} accessibilityState={{ expanded: open }} onPress={onToggle} style={[styles.altButton, open && { backgroundColor: colors.ink }]}>
            <Ionicons name="swap-horizontal" size={13} color={open ? colors.background : colors.mint} />
            <Text style={[styles.altText, open && { color: colors.background }]}>alternatives</Text>
          </Pressable>
        ) : null}
      </View>
      {open && swaps.length ? <SwapList dish={item.name} swaps={swaps} /> : null}
    </View>
  );
}

function MealBody({ plan, step, onToggle }: { plan: Plan; step: DayStep; onToggle: ToggleTask }) {
  const slot = step.slot!;
  const audit = plan.content.menuAudit[slot];
  const meal = plan.content.nutrition?.meals[slot];
  const [openSwap, setOpenSwap] = useState<string | null>(null);
  return (
    <>
      {meal?.items.length ? (
        <>
          <SubLabel text="from your menu" />
          <AppText variant="caption" style={{ marginTop: -4 }}>{nutritionLine(meal.totals)}</AppText>
          {meal.items.map((item, index) => (
            <MenuDish key={`${item.name}-${index}`} item={item} open={openSwap === item.name} onToggle={() => setOpenSwap((current) => (current === item.name ? null : item.name))} />
          ))}
        </>
      ) : null}
      {audit.avoid.length ? (
        <View style={styles.pills}>
          {audit.avoid.map((food) => <Pill key={food} label={food} icon="close" color={colors.danger} tone={colors.dangerSoft} style={{ maxWidth: '100%' }} />)}
        </View>
      ) : null}
      {step.items.length ? (
        <>
          <SubLabel text="add to this meal" />
          {step.items.map(({ item, task }) => <AddOnRow key={item.id} item={item} task={task} onToggle={onToggle} />)}
        </>
      ) : null}
      {audit.tweaks.length ? (
        <>
          <SubLabel text="how to eat it" />
          {audit.tweaks.map((tweak, index) => (
            <NumberedRow key={tweak} index={index}>
              <AppText variant="label" style={{ fontFamily: fonts.medium, lineHeight: 21 }}>{tweak}</AppText>
            </NumberedRow>
          ))}
        </>
      ) : null}
      {slot === 'lunch' || slot === 'dinner' ? (
        <View style={styles.tip}>
          <Ionicons name="walk-outline" size={15} color={colors.mint} />
          <AppText variant="caption" style={{ flex: 1 }}>Then a 10-minute walk: it lowers the sugar spike after the meal.</AppText>
        </View>
      ) : null}
    </>
  );
}

function MoveBody({ plan, step, onToggle }: { plan: Plan; step: DayStep; onToggle: ToggleTask }) {
  const { workout } = plan.content;
  const task = step.tasks[0];
  return (
    <>
      {workout.lowEnergyNote ? <AppText variant="caption" color={colors.lilac}>{workout.lowEnergyNote}</AppText> : null}
      {workout.spaceNote ? <AppText variant="caption" color={colors.lilac}>{workout.spaceNote}</AppText> : null}
      {workout.exercises.map((exercise, index) => (
        <NumberedRow key={exercise.id} index={index}>
          <View style={styles.rowBetween}>
            <AppText variant="label" style={{ flex: 1 }}>{exercise.name}</AppText>
            <AppText variant="caption" color={colors.lilac} style={{ fontFamily: fonts.semi }}>{exercise.prescription}</AppText>
          </View>
          {exercise.how ? <AppText variant="caption" color={colors.inkSoft}>{exercise.how}</AppText> : null}
          <AppText variant="caption">{exercise.benefit}</AppText>
        </NumberedRow>
      ))}
      {task ? (
        <Button title={task.done ? 'Done for today' : 'Mark workout done'} icon={task.done ? 'checkmark-circle' : 'checkmark'} variant={task.done ? 'soft' : 'primary'} size="sm" onPress={() => onToggle(task.key, !task.done)} style={{ marginTop: space.sm }} />
      ) : null}
    </>
  );
}

function MorningBody({ step, onToggle }: { step: DayStep; onToggle: ToggleTask }) {
  return (
    <>
      {step.items.map(({ item, task }) => <AddOnRow key={item.id} item={item} task={task} onToggle={onToggle} />)}
      <View style={styles.tip}>
        <Ionicons name="sunny-outline" size={15} color={colors.butterDeep} />
        <AppText variant="caption" style={{ flex: 1 }}>Five minutes of morning sunlight sets your body clock for better sleep tonight.</AppText>
      </View>
    </>
  );
}

function RestBody({ plan, step, onToggle }: { plan: Plan; step: DayStep; onToggle: ToggleTask }) {
  const task = step.tasks[0];
  return (
    <>
      <AppText variant="body">{plan.content.sleepFix.why}</AppText>
      {task ? (
        <Button title={task.done ? 'Done for today' : 'I’ll do this tonight'} icon={task.done ? 'checkmark-circle' : 'checkmark'} variant={task.done ? 'soft' : 'primary'} size="sm" onPress={() => onToggle(task.key, !task.done)} style={{ marginTop: space.sm }} />
      ) : null}
    </>
  );
}

function StepCard({ plan, step, index, isLast, isNext, onToggle }: { plan: Plan; step: DayStep; index: number; isLast: boolean; isNext: boolean; onToggle: ToggleTask }) {
  const look = STEP_STYLE[step.slot ?? step.kind];
  const done = isStepDone(step);
  const verdict = step.slot ? VERDICT[plan.content.menuAudit[step.slot].verdict] : null;
  // Up next starts open; once the user taps a step, her choice wins.
  const [toggled, setToggled] = useState<boolean | null>(null);
  const expanded = toggled ?? isNext;
  return (
    <Animated.View entering={FadeInDown.delay(index * 60).duration(420)} style={styles.step}>
      <View style={styles.rail}>
        <View style={[styles.dot, { backgroundColor: done ? look.color : look.tone, borderColor: look.color }]}>
          <Ionicons name={done ? 'checkmark' : look.icon} size={done ? 14 : 15} color={done ? colors.white : look.color} />
        </View>
        {!isLast ? <View style={styles.line} /> : null}
      </View>
      <View style={[styles.body, isNext && styles.bodyNext]}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={`${step.title} at ${step.time}`} onPress={() => setToggled(!expanded)} style={{ gap: 2 }}>
          <View style={styles.rowBetween}>
            <AppText variant="tiny" color={look.color}>{step.time}</AppText>
            <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
          </View>
          <View style={styles.rowBetween}>
            <AppText variant="title" italic style={{ fontSize: 24, lineHeight: 28, flex: 1 }}>{step.title}</AppText>
            {isNext ? <Pill label="up next" color={colors.primaryDeep} tone={colors.primarySoft} /> : verdict && expanded ? <Pill label={verdict.label} color={verdict.color} tone={verdict.tone} /> : null}
          </View>
          <AppText variant="caption" color={colors.inkSoft} numberOfLines={expanded ? undefined : 1}>{step.subtitle}</AppText>
        </Pressable>
        {expanded ? (
          <>
            {step.kind === 'meal' ? <MealBody plan={plan} step={step} onToggle={onToggle} /> : null}
            {step.kind === 'move' ? <MoveBody plan={plan} step={step} onToggle={onToggle} /> : null}
            {step.kind === 'morning' ? <MorningBody step={step} onToggle={onToggle} /> : null}
            {step.kind === 'rest' ? <RestBody plan={plan} step={step} onToggle={onToggle} /> : null}
          </>
        ) : null}
      </View>
    </Animated.View>
  );
}

/** The whole day as one timeline: what to eat and add at each meal, when to move, and when to rest. */
export function DayTimeline({ plan, steps, nextKey, onToggle }: { plan: Plan; steps: DayStep[]; nextKey?: string; onToggle: ToggleTask }) {
  return (
    <View>
      {steps.map((step, index) => (
        <StepCard key={step.key} plan={plan} step={step} index={index} isLast={index === steps.length - 1} isNext={step.key === nextKey} onToggle={onToggle} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  step: { flexDirection: 'row', gap: space.sm },
  rail: { width: 30, alignItems: 'center', paddingTop: space.md },
  dot: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, width: 1, backgroundColor: 'rgba(43,34,48,0.12)', marginVertical: 4 },
  body: { flex: 1, gap: space.sm, padding: space.md + 2, marginBottom: space.md, borderRadius: radius.lg, backgroundColor: 'rgba(255,255,255,0.58)', borderWidth: 1, borderColor: colors.glassBorder },
  bodyNext: { backgroundColor: 'rgba(255,255,255,0.85)', borderColor: colors.primarySoft },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dish: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 6 },
  dishName: { fontFamily: fonts.semi, fontSize: 14.5, color: colors.ink },
  dishCaption: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.muted },
  altButton: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: colors.mintSoft },
  altText: { fontFamily: fonts.semi, fontSize: 11.5, color: colors.mint },
  tip: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingTop: space.sm },
});
