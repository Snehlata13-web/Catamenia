import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { MealEditor } from '@/components/MealEditor';
import { MenuScanButton } from '@/components/MenuScanButton';
import { biggestGapLine, NutritionPanel } from '@/components/Nutrition';
import { Screen } from '@/components/Screen';
import { AppText, Button, Card, Chip, ErrorView, haptic, LoadingView, nativeExit } from '@/components/ui';
import { useDishes, useMe, useMenuNutrition, useSaveMenu, useWeeklyMenu } from '@/hooks/useData';
import { MEAL_SLOTS, MENU_DAYS, MENU_EYEBROW } from '@/lib/options';
import { colors, space, TAB_BAR_SPACE } from '@/lib/theme';
import type { DayMenu, MealSlot, MenuDayKey, WeeklyMenu } from '@/lib/types';

const EMPTY_DAY: DayMenu = { breakfast: '', lunch: '', snack: '', dinner: '' };
const WEEKDAY_KEYS: MenuDayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_NAMES: Partial<Record<MenuDayKey, string>> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

/** Which saved menu today's plan uses, and what the selected tab means, in one plain sentence. */
function dayNote(day: MenuDayKey, today: MenuDayKey, todayHasOwn: boolean) {
  const todayName = DAY_NAMES[today];
  if (day === 'default') {
    return todayHasOwn
      ? `Used on days without their own menu. Today (${todayName}) has its own menu, so today’s plan uses that.`
      : 'Used on every day that doesn’t have its own menu, including today.';
  }
  const name = DAY_NAMES[day];
  return day === today ? `Only for ${name}s, and today’s plan uses it. Other days use Every day.` : `Only for ${name}s. Other days use Every day.`;
}

function DayNutrition({ nutrition }: { nutrition: ReturnType<typeof useMenuNutrition> }) {
  const data = nutrition.data;
  if (!data?.hasItems) return null;
  return (
    <Card style={{ gap: space.md, padding: space.lg }}>
      <View style={styles.rowBetween}>
        <AppText variant="title" italic style={{ fontSize: 19, lineHeight: 24, flex: 1 }}>{biggestGapLine(data.nutrients)}</AppText>
        {nutrition.isFetching ? <ActivityIndicator size="small" color={colors.muted} /> : null}
      </View>
      <NutritionPanel nutrients={data.nutrients} />
      {data.unknownItems.length ? <AppText variant="caption" color={colors.butterDeep}>Not counted yet: {data.unknownItems.join(', ')}</AppText> : null}
    </Card>
  );
}

export default function MenuScreen() {
  const me = useMe();
  const menu = useWeeklyMenu();
  const dishes = useDishes();
  const saveMenu = useSaveMenu();
  // Until a tab is picked, open the menu today's plan actually uses.
  const [pickedDay, setDay] = useState<MenuDayKey | null>(null);
  const today = WEEKDAY_KEYS[new Date().getDay()];
  const todayHasOwn = Boolean(menu.data?.[today]);
  const day = pickedDay ?? (todayHasOwn ? today : 'default');
  // Today's tab sits right after Every day so it is always in view.
  const dayTabs = [...MENU_DAYS].sort((a, b) => Number(b.value === 'default') - Number(a.value === 'default') || Number(b.value === today) - Number(a.value === today));
  // Only days the user has edited since the last save; everything else shows the saved menu.
  const [edits, setEdits] = useState<Partial<WeeklyMenu>>({});
  const [justSaved, setJustSaved] = useState(false);
  const [scannedDays, setScannedDays] = useState<MenuDayKey[]>([]);

  const saved = menu.data?.[day] ?? EMPTY_DAY;
  const current = edits[day] ?? saved;
  const nutrition = useMenuNutrition(current);

  if (menu.isPending) return <LoadingView />;
  if (menu.isError) return <ErrorView message={menu.error.message} onRetry={() => menu.refetch()} />;

  const changedMenus = Object.fromEntries(
    Object.entries(edits).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(menu.data[key as MenuDayKey] ?? EMPTY_DAY)),
  ) as Partial<Record<MenuDayKey, DayMenu>>;
  const hasUnsavedChanges = Object.keys(changedMenus).length > 0;
  // Each day's detected meals replace its saved text; meals not detected are left unchanged.
  const fillFromPhoto = (scanned: Partial<Record<MenuDayKey, DayMenu>>) => {
    setJustSaved(false);
    const days = Object.keys(scanned) as MenuDayKey[];
    setScannedDays(days);
    setEdits((all) => {
      const next = { ...all };
      for (const scannedDay of days) {
        const scannedMenu = scanned[scannedDay];
        if (!scannedMenu) continue;
        const base = all[scannedDay] ?? menu.data[scannedDay] ?? EMPTY_DAY;
        next[scannedDay] = Object.fromEntries(
          MEAL_SLOTS.map(({ value: slot }) => [slot, scannedMenu[slot] || base[slot]]),
        ) as DayMenu;
      }
      return next;
    });
  };
  const update = (slot: MealSlot, value: string) => {
    setJustSaved(false);
    setEdits((all) => ({ ...all, [day]: { ...(all[day] ?? saved), [slot]: value } }));
  };
  const save = () =>
    saveMenu.mutate(
      changedMenus,
      {
        onSuccess: () => {
          setEdits({});
          setScannedDays([]);
          setJustSaved(true);
          haptic('success');
        },
      },
    );

  return (
    <View style={{ flex: 1 }}>
      <Screen eyebrow={MENU_EYEBROW[me.data?.profile.mealSource ?? 'hostel']} title="Menu" bottomInset={TAB_BAR_SPACE + 70} aura={[colors.peach, colors.butter, colors.blush]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: space.xl }} style={{ marginHorizontal: -space.xl }}>
          {dayTabs.map((option) => (
            <Chip
              key={option.value}
              label={option.value === today ? `${option.label} · today` : option.label}
              icon={menu.data[option.value] ? 'checkmark' : undefined}
              selected={day === option.value}
              onPress={() => {
                setJustSaved(false);
                setDay(option.value);
              }}
            />
          ))}
        </ScrollView>
        <AppText variant="caption" style={{ marginTop: -space.sm }}>{dayNote(day, today, todayHasOwn)}</AppText>
        <MenuScanButton day={day} onScanned={fillFromPhoto} />
        {scannedDays.length > 0 ? (
          <AppText variant="caption" color={colors.mint} style={{ marginTop: -space.sm }}>
            {scannedDays.length > 1 ? 'Week menu filled from your photo. Review each day, then save.' : 'Filled from your photo. Check it, then save.'}
          </AppText>
        ) : null}
        <DayNutrition nutrition={nutrition} />
        <Animated.View key={day} entering={FadeIn.duration(250)} style={{ gap: space.md }}>
          {MEAL_SLOTS.map((slot, index) => (
            <MealEditor
              key={slot.value}
              index={index}
              slot={slot}
              value={current[slot.value]}
              onChange={(value) => update(slot.value, value)}
              dishes={dishes.data ?? []}
              nutrition={nutrition.data?.meals[slot.value]}
            />
          ))}
        </Animated.View>
      </Screen>
      {hasUnsavedChanges || justSaved ? (
        <Animated.View entering={FadeInDown.duration(300)} exiting={nativeExit(FadeOutDown.duration(200))} style={styles.saveBar}>
          <Button
            title={justSaved && !hasUnsavedChanges ? 'Saved' : 'Save menu'}
            icon={justSaved && !hasUnsavedChanges ? 'checkmark' : 'arrow-forward'}
            variant={justSaved && !hasUnsavedChanges ? 'soft' : 'primary'}
            onPress={save}
            loading={saveMenu.isPending}
            disabled={!hasUnsavedChanges}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.md },
  saveBar: { position: 'absolute', left: space.xl, right: space.xl, bottom: TAB_BAR_SPACE + 4 },
});
