import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { colors, fonts, radius, space } from '@/lib/theme';
import type { DishSwap } from '@/lib/types';
import { nutritionLine } from './Nutrition';
import { AppText } from './ui';

/** Healthier alternatives for one dish; with `onUse`, each can replace the dish in the menu. */
export function SwapList({ dish, swaps, onUse }: { dish: string; swaps: DishSwap[]; onUse?: (swap: DishSwap) => void }) {
  return (
    <Animated.View entering={FadeInDown.duration(220)} style={styles.panel}>
      <AppText variant="tiny">instead of {dish.toLowerCase()}, if you can</AppText>
      {swaps.map((swap) => (
        <View key={swap.name} style={styles.row}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.name}>{swap.name}</Text>
            <Text style={styles.caption}>{swap.serving} · {nutritionLine(swap.nutrition)}</Text>
            {swap.reasons.length ? (
              <View style={styles.reasons}>
                {swap.reasons.map((reason) => (
                  <Text key={reason} style={styles.reason}>{reason}</Text>
                ))}
              </View>
            ) : null}
          </View>
          {onUse ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Use ${swap.name} instead of ${dish}`} onPress={() => onUse(swap)} style={styles.use}>
              <Ionicons name="swap-horizontal" size={14} color={colors.background} />
              <Text style={styles.useText}>Use</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.6)', borderWidth: 1, borderColor: colors.glassBorder },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.line },
  name: { fontFamily: fonts.semi, fontSize: 14, color: colors.ink },
  caption: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.muted },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  reason: { fontFamily: fonts.medium, fontSize: 11, color: colors.mint, backgroundColor: colors.mintSoft, paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill, overflow: 'hidden' },
  use: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.ink },
  useText: { fontFamily: fonts.semi, fontSize: 12.5, color: colors.background },
});
