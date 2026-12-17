import { StyleSheet, View } from 'react-native';
import type { HealthTip } from '@/lib/types';
import { colors, space } from '@/lib/theme';
import { AppText, Card, Enter, IconBubble, type IconName } from './ui';

const TIP_STYLE: Record<HealthTip['kind'], { icon: IconName; color: string; tone: string }> = {
  water: { icon: 'water-outline', color: colors.skyDeep, tone: colors.skySoft },
  sun: { icon: 'sunny-outline', color: colors.butterDeep, tone: colors.butterSoft },
  move: { icon: 'walk-outline', color: colors.mint, tone: colors.mintSoft },
  warmth: { icon: 'flame-outline', color: colors.peachDeep, tone: colors.peachSoft },
  food: { icon: 'leaf-outline', color: colors.mint, tone: colors.mintSoft },
  air: { icon: 'cloud-outline', color: colors.lilac, tone: colors.lilacSoft },
};

export function HealthTips({ tips }: { tips: HealthTip[] }) {
  return (
    <View style={{ gap: space.sm }}>
      {tips.map((tip, index) => {
        const style = TIP_STYLE[tip.kind];
        return (
          <Enter key={tip.id} index={index}>
            <Card style={styles.tip}>
              <IconBubble icon={style.icon} color={style.color} tone={style.tone} size={38} />
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="label">{tip.title}</AppText>
                <AppText variant="caption" color={colors.inkSoft}>{tip.text}</AppText>
              </View>
            </Card>
          </Enter>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, padding: space.md },
});
