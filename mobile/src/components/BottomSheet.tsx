import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, space } from '@/lib/theme';
import { AppText, IconBubble, IconButton, nativeExit, type IconName } from './ui';

const EXIT_MS = 240;

type BottomSheetProps = {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  icon?: IconName;
  accent?: string;
  tone?: string;
  children: ReactNode;
  footer?: ReactNode;
};

/** Frosted slide-up sheet. Content unmounts first so its exit animation plays before the modal closes. */
export function BottomSheet({ open, onClose, eyebrow, title, icon, accent = colors.ink, tone = colors.glassStrong, children, footer }: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setMounted(false), EXIT_MS);
    return () => clearTimeout(timer);
  }, [open]);

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {open ? (
        <View style={styles.root}>
          <Animated.View entering={FadeIn.duration(240)} exiting={nativeExit(FadeOut.duration(EXIT_MS))} style={StyleSheet.absoluteFill}>
            <BlurView intensity={18} tint="dark" style={StyleSheet.absoluteFill} />
            <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} onPress={onClose} accessibilityLabel="Dismiss" />
          </Animated.View>
          <Animated.View
            entering={SlideInDown.duration(420).easing(Easing.out(Easing.cubic))}
            exiting={nativeExit(SlideOutDown.duration(EXIT_MS))}
            style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}
          >
            <View style={styles.handle} />
            <View style={styles.header}>
              {icon ? <IconBubble icon={icon} color={accent} tone={tone} size={46} /> : null}
              <View style={{ flex: 1 }}>
                {eyebrow ? <AppText variant="tiny">{eyebrow}</AppText> : null}
                <AppText variant="title" italic>{title}</AppText>
              </View>
              <IconButton icon="close" label="Close" onPress={onClose} size={38} />
            </View>
            <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
              {children}
            </ScrollView>
            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </Animated.View>
        </View>
      ) : null}
    </Modal>
  );
}

export function SheetNote({ icon = 'information-circle-outline', text }: { icon?: IconName; text: string }) {
  return (
    <View style={styles.note}>
      <Ionicons name={icon} size={16} color={colors.muted} />
      <AppText variant="caption" style={{ flex: 1 }}>{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', backgroundColor: colors.background, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingTop: space.sm },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(43,34,48,0.15)', marginBottom: space.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingBottom: space.lg },
  content: { paddingHorizontal: space.xl, paddingBottom: space.lg, gap: space.sm },
  footer: { paddingHorizontal: space.xl, paddingTop: space.sm },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingTop: space.sm },
});
