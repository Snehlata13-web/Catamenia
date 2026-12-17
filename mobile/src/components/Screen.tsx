import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWinterMode } from '@/hooks/useData';
import { colors, space, winterAura, winterTheme } from '@/lib/theme';
import { WinterContext } from '@/lib/winter';
import { Aura } from './Aura';
import { Snowfall } from './Snowfall';
import { AppText, IconButton } from './ui';

const DEFAULT_AURA: [string, string, string] = [colors.blush, colors.lavender, colors.peach];

type ScreenProps = {
  children: ReactNode;
  eyebrow?: string;
  title?: string;
  back?: boolean;
  headerRight?: ReactNode;
  footer?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  bottomInset?: number;
  aura?: [string, string, string];
};

/** Page shell: drifting aura backdrop, optional serif header, scroll content and a sticky footer. */
export function Screen({ children, eyebrow, title, back, headerRight, footer, refreshing, onRefresh, contentStyle, bottomInset = 0, aura = DEFAULT_AURA }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const winter = useWinterMode();
  return (
    <WinterContext value={winter}>
      <View style={[styles.root, winter && { backgroundColor: winterTheme.background }]}>
        <Aura tones={winter ? winterAura(aura) : aura} background={winter ? winterTheme.background : undefined} />
        {winter ? <Snowfall /> : null}
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={{ height: insets.top + space.sm }} />
          {back || headerRight ? (
            <View style={styles.topBar}>
              {back ? <IconButton icon="arrow-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : <View />}
              {headerRight}
            </View>
          ) : null}
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[styles.content, { paddingBottom: (footer ? space.lg : insets.bottom + space.xxl) + bottomInset }, contentStyle]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={onRefresh ? <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.ink} colors={[colors.primary]} /> : undefined}
          >
            {title ? (
              <View style={{ marginBottom: space.xs }}>
                {eyebrow ? <AppText variant="tiny">{eyebrow}</AppText> : null}
                <AppText variant="hero">{title}</AppText>
              </View>
            ) : null}
            {children}
          </ScrollView>
          {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>{footer}</View> : null}
        </KeyboardAvoidingView>
      </View>
    </WinterContext>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xl, paddingBottom: space.sm },
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, gap: space.xl },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md },
});
