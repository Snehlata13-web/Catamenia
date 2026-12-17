import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { isExactDish, itemText, parseMenuItems, searchDishes, serializeMenuItems, type MenuItem } from '@/lib/menuItems';
import { colors, fonts, radius, space } from '@/lib/theme';
import type { Dish, DishSwap, MealNutrition, MealSlot } from '@/lib/types';
import { nutritionLine } from './Nutrition';
import { SwapList } from './Swaps';
import { AppText, Enter, haptic, type IconName } from './ui';

const MEAL_ACCENT: Record<MealSlot, string> = {
  breakfast: colors.butterDeep,
  lunch: colors.peachDeep,
  snack: colors.mint,
  dinner: colors.lilac,
};

const QUICK_PICKS: Record<MealSlot, string[]> = {
  breakfast: ['Poha', 'Upma', 'Idli', 'Aloo paratha', 'Besan chilla', 'Boiled egg', 'Bread', 'Chai', 'Milk'],
  lunch: ['Dal', 'Rice', 'Roti', 'Rajma', 'Chole', 'Mix veg', 'Salad', 'Curd'],
  snack: ['Chai', 'Biscuits', 'Samosa', 'Pakora', 'Namkeen', 'Roasted chana', 'Fruit', 'Sprouts'],
  dinner: ['Dal', 'Roti', 'Rice', 'Mix veg', 'Paneer sabzi', 'Khichdi', 'Egg curry', 'Chicken curry'],
};
const MAX_QUANTITY = 4;

type ItemInfo = { line: string; source: 'catalogue' | 'estimate' | 'unknown' | null; swaps: DishSwap[] };

/** Totals of the analysed items that came from one written item ("2 Roti"). */
function itemInfo(meal: MealNutrition | undefined, text: string): ItemInfo {
  const parts = meal?.items.filter((item) => item.text === text) ?? [];
  if (parts.length === 0) return { line: '', source: null, swaps: [] };
  const sum = (key: 'kcal' | 'protein' | 'fiber') => parts.reduce((total, part) => total + part.nutrition[key], 0);
  const source = parts.some((p) => p.source === 'unknown') ? 'unknown' : parts.some((p) => p.source === 'estimate') ? 'estimate' : 'catalogue';
  return { line: nutritionLine({ kcal: sum('kcal'), protein: sum('protein'), fiber: sum('fiber') }), source, swaps: parts.length === 1 ? (parts[0].swaps ?? []) : [] };
}

function FoodChip({ item, selected, unknown, onPress }: { item: MenuItem; selected: boolean; unknown: boolean; onPress: () => void }) {
  return (
    <Animated.View layout={LinearTransition.duration(180)}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={`${item.name}${item.quantity > 1 ? `, ${item.quantity} servings` : ''}`} onPress={onPress} style={[styles.chip, selected && styles.chipSelected]}>
        {item.quantity > 1 ? <Text style={[styles.chipQty, selected && { color: colors.background }]}>{item.quantity}×</Text> : null}
        <Text style={[styles.chipText, selected && { color: colors.background }]} numberOfLines={1}>{item.name}</Text>
        {unknown ? <View style={styles.unknownDot} /> : null}
      </Pressable>
    </Animated.View>
  );
}

function ActionButton({ icon, label, onPress, color = colors.inkSoft, active }: { icon: IconName; label: string; onPress: () => void; color?: string; active?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={onPress} style={[styles.action, active && { backgroundColor: colors.mintSoft }]}>
      <Ionicons name={icon} size={15} color={color} />
      <Text style={[styles.actionText, { color }]}>{label}</Text>
    </Pressable>
  );
}

/** Details and actions for the tapped dish: what it gives, servings, alternatives and remove. */
function ItemPanel({ item, info, onQuantity, onRemove, onSwap }: { item: MenuItem; info: ItemInfo; onQuantity: (quantity: number) => void; onRemove: () => void; onSwap: (swap: DishSwap) => void }) {
  const [showSwaps, setShowSwaps] = useState(false);
  return (
    <Animated.View entering={FadeInDown.duration(200)} style={styles.panel}>
      <AppText variant="caption" color={info.source === 'unknown' ? colors.butterDeep : colors.inkSoft}>
        {info.source === 'unknown' ? 'Not counted yet. We’ll estimate it soon.' : `${info.line}${info.source === 'estimate' ? ' · estimated' : ''}`}
      </AppText>
      <View style={styles.actions}>
        <View style={styles.stepper}>
          <Pressable accessibilityRole="button" accessibilityLabel="One serving less" hitSlop={8} disabled={item.quantity <= 1} onPress={() => onQuantity(item.quantity - 1)}>
            <Ionicons name="remove" size={16} color={item.quantity <= 1 ? colors.line : colors.ink} />
          </Pressable>
          <Text style={styles.stepperValue}>{item.quantity}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="One serving more" hitSlop={8} disabled={item.quantity >= MAX_QUANTITY} onPress={() => onQuantity(item.quantity + 1)}>
            <Ionicons name="add" size={16} color={item.quantity >= MAX_QUANTITY ? colors.line : colors.ink} />
          </Pressable>
        </View>
        {info.swaps.length ? <ActionButton icon="swap-horizontal" label="Alternatives" color={colors.mint} active={showSwaps} onPress={() => setShowSwaps((open) => !open)} /> : null}
        <View style={{ flex: 1 }} />
        <ActionButton icon="trash-outline" label="Remove" color={colors.danger} onPress={onRemove} />
      </View>
      {showSwaps ? <SwapList dish={item.name} swaps={info.swaps} onUse={onSwap} /> : null}
    </Animated.View>
  );
}

function AddFood({ dishes, taken, slot, onAdd, onClose }: { dishes: Dish[]; taken: Set<string>; slot: MealSlot; onAdd: (name: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const typed = query.trim();
  const matches = searchDishes(dishes, query, 5).filter((dish) => !taken.has(dish.name.toLowerCase()));
  const quickPicks = QUICK_PICKS[slot].filter((name) => !taken.has(name.toLowerCase()));
  const add = (name: string) => {
    onAdd(name);
    setQuery('');
  };
  const submit = () => {
    if (matches[0] && isExactDish(dishes, typed)) add(matches[0].name);
    else if (typed) add(typed);
  };
  return (
    <Animated.View entering={FadeIn.duration(200)} style={{ gap: space.sm }}>
      <View style={styles.search}>
        <Ionicons name="search-outline" size={15} color={colors.muted} />
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={submit}
          placeholder="Search or type any dish"
          placeholderTextColor={colors.muted}
          returnKeyType="done"
          maxLength={60}
          style={styles.searchInput}
          accessibilityLabel="Search food"
        />
        <Pressable accessibilityRole="button" accessibilityLabel="Done adding" hitSlop={8} onPress={onClose}>
          <Text style={styles.done}>Done</Text>
        </Pressable>
      </View>
      {typed ? (
        <View>
          {matches.map((dish) => (
            <Pressable key={dish.id} accessibilityRole="button" accessibilityLabel={`Add ${dish.name}`} onPress={() => add(dish.name)} style={styles.suggestion}>
              <Text style={styles.suggestionTitle} numberOfLines={1}>{dish.name}</Text>
              <Text style={styles.suggestionCaption} numberOfLines={1}>{dish.serving} · {Math.round(dish.nutrition.protein)} g protein</Text>
            </Pressable>
          ))}
          {!isExactDish(dishes, typed) ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Add ${typed}`} onPress={() => add(typed)} style={styles.suggestion}>
              <Text style={styles.suggestionTitle} numberOfLines={1}>Add “{typed}”</Text>
              <Text style={styles.suggestionCaption}>not in our list, we’ll estimate it</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} keyboardShouldPersistTaps="handled">
          {quickPicks.map((name) => (
            <Pressable key={name} accessibilityRole="button" accessibilityLabel={`Add ${name}`} onPress={() => add(name)} style={styles.quick}>
              <Text style={styles.quickText}>+ {name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </Animated.View>
  );
}

type MealEditorProps = {
  slot: { value: MealSlot; label: string; icon: IconName };
  value: string;
  onChange: (value: string) => void;
  dishes: Dish[];
  nutrition?: MealNutrition;
  index: number;
};

export function MealEditor({ slot, value, onChange, dishes, nutrition, index }: MealEditorProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const items = parseMenuItems(value);
  const taken = new Set(items.map((item) => item.name.toLowerCase()));
  const selectedItem = selected != null ? items[selected] : undefined;

  const save = (next: MenuItem[]) => onChange(serializeMenuItems(next));
  const replaceSelected = (changes: Partial<MenuItem>) => save(items.map((item, i) => (i === selected ? { ...item, ...changes } : item)));

  return (
    <Enter index={index}>
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={[styles.accent, { backgroundColor: MEAL_ACCENT[slot.value] }]} />
          <AppText variant="title" italic style={styles.title}>{slot.label}</AppText>
          <AppText variant="caption" style={{ marginLeft: 'auto' }}>
            {items.length && nutrition?.totals.kcal ? `${Math.round(nutrition.totals.kcal)} kcal · ${Math.round(nutrition.totals.protein)} g protein` : ''}
          </AppText>
        </View>

        <View style={styles.chips}>
          {items.map((item, i) => (
            <FoodChip
              key={`${item.name}-${i}`}
              item={item}
              selected={selected === i}
              unknown={itemInfo(nutrition, itemText(item)).source === 'unknown'}
              onPress={() => {
                haptic();
                setAdding(false);
                setSelected((current) => (current === i ? null : i));
              }}
            />
          ))}
          {!adding ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Add food to ${slot.label}`}
              onPress={() => {
                setSelected(null);
                setAdding(true);
              }}
              style={styles.addChip}
            >
              <Ionicons name="add" size={14} color={colors.inkSoft} />
              <Text style={styles.addText}>{items.length ? 'Add' : 'Add food'}</Text>
            </Pressable>
          ) : null}
        </View>

        {selectedItem ? (
          <ItemPanel
            key={selected}
            item={selectedItem}
            info={itemInfo(nutrition, itemText(selectedItem))}
            onQuantity={(quantity) => replaceSelected({ quantity })}
            onRemove={() => {
              haptic();
              save(items.filter((_, i) => i !== selected));
              setSelected(null);
            }}
            onSwap={(swap) => {
              haptic('success');
              replaceSelected({ name: swap.name, quantity: 1 });
              setSelected(null);
            }}
          />
        ) : null}

        {adding ? (
          <AddFood
            dishes={dishes}
            taken={taken}
            slot={slot.value}
            onAdd={(name) => {
              haptic();
              if (!taken.has(name.toLowerCase())) save([...items, { name, quantity: 1 }]);
            }}
            onClose={() => setAdding(false)}
          />
        ) : null}
      </View>
    </Enter>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: 'rgba(255,255,255,0.5)', borderWidth: 1, borderColor: colors.glassBorder },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  accent: { width: 6, height: 6, borderRadius: 3 },
  title: { fontSize: 22, lineHeight: 26 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: 13, borderRadius: radius.pill, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  chipSelected: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: fonts.medium, fontSize: 13.5, color: colors.ink, maxWidth: 200 },
  chipQty: { fontFamily: fonts.serifItalic, fontSize: 15, color: colors.primaryDeep },
  unknownDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.butterDeep },
  addChip: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 34, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(43,34,48,0.2)' },
  addText: { fontFamily: fonts.medium, fontSize: 13, color: colors.inkSoft },
  panel: { gap: space.sm, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.line },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.md, height: 32, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  stepperValue: { fontFamily: fonts.semi, fontSize: 13.5, color: colors.ink, minWidth: 10, textAlign: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 10, borderRadius: radius.pill },
  actionText: { fontFamily: fonts.semi, fontSize: 12.5 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, paddingHorizontal: space.md },
  searchInput: { flex: 1, height: 40, fontFamily: fonts.medium, fontSize: 14, color: colors.ink, outlineWidth: 0, backgroundColor: 'transparent' },
  done: { fontFamily: fonts.semi, fontSize: 13, color: colors.primaryDeep },
  suggestion: { paddingVertical: 9, paddingHorizontal: space.xs, borderBottomWidth: 1, borderBottomColor: colors.line },
  suggestionTitle: { fontFamily: fonts.semi, fontSize: 14, color: colors.ink },
  suggestionCaption: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.muted },
  quick: { height: 30, paddingHorizontal: 11, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.6)' },
  quickText: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.inkSoft },
});
