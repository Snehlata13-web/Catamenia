import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import type { ProfileSectionKey } from '@/components/ProfileSections';
import { Screen } from '@/components/Screen';
import { AppText, Card, Enter, LoadingView, PressableScale } from '@/components/ui';
import { useCycleStatus, useDeleteAccount, useMe, useStreak, useUpdateProfile } from '@/hooks/useData';
import { DIET_OPTIONS, labelFor, WORKOUT_SPACE_OPTIONS } from '@/lib/options';
import { colors, fonts, radius, space, TAB_BAR_SPACE } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';

function confirmAction(title: string, message: string, confirmLabel: string, onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

function SettingTile({ index, title, value, onPress }: { index: number; title: string; value: string; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={styles.tile} scaleTo={0.97}>
      <AppText style={styles.tileNumeral}>{String(index + 1).padStart(2, '0')}</AppText>
      <View style={{ gap: 2 }}>
        <AppText variant="title" italic style={{ fontSize: 24, lineHeight: 28 }}>{title}</AppText>
        <AppText variant="caption" numberOfLines={1}>{value}</AppText>
      </View>
    </PressableScale>
  );
}

function TextAction({ title, onPress, danger }: { title: string; onPress: () => void; danger?: boolean }) {
  return (
    <PressableScale accessibilityRole="button" onPress={onPress} scaleTo={0.97} style={styles.textAction}>
      <AppText variant="title" italic color={danger ? colors.danger : colors.ink} style={{ fontSize: 22 }}>{title}</AppText>
      <Ionicons name="arrow-forward" size={18} color={danger ? colors.danger : colors.inkSoft} />
    </PressableScale>
  );
}

export default function ProfileScreen() {
  const me = useMe();
  const cycle = useCycleStatus();
  const streak = useStreak();
  const { signOut } = useAuth();
  const deleteAccount = useDeleteAccount();
  const updateProfile = useUpdateProfile();

  if (!me.data) return <LoadingView />;
  const { name, email, profile } = me.data;
  const edit = (section: ProfileSectionKey) => router.push({ pathname: '/edit-profile', params: { section } });
  const symptomCount = profile.symptoms.length;

  const settings: { section: ProfileSectionKey; title: string; value: string }[] = [
    { section: 'health', title: 'How you feel', value: symptomCount ? `${symptomCount} signs noted` : 'Nothing noted' },
    { section: 'cycle', title: 'Cycle', value: `${profile.avgCycleLength} · ${profile.avgPeriodLength} days` },
    { section: 'food', title: 'Food', value: labelFor(DIET_OPTIONS, profile.diet) },
    { section: 'budget', title: 'Daily budget', value: `₹${profile.dailyExtraBudget}` },
    { section: 'workout', title: 'Movement', value: `${profile.workoutMinutes} min · ${labelFor(WORKOUT_SPACE_OPTIONS, profile.workoutSpace)}` },
    { section: 'about', title: 'About you', value: [profile.age && `${profile.age} yrs`, profile.heightCm && `${profile.heightCm} cm`, profile.weightKg && `${profile.weightKg} kg`].filter(Boolean).join(' · ') || 'Add age, height, weight' },
  ];

  return (
    <Screen bottomInset={TAB_BAR_SPACE} aura={[colors.lavender, colors.blush, colors.sky]}>
      <Enter style={styles.hero}>
        <View style={styles.avatar}>
          <AppText style={styles.avatarText}>{name.charAt(0).toUpperCase()}</AppText>
        </View>
        <AppText variant="hero" italic style={{ marginTop: space.md }}>{name}</AppText>
        {email ? <AppText variant="caption">{email}</AppText> : null}
      </Enter>

      <Enter index={1}>
        <Card style={styles.stats}>
          <View style={styles.stat}>
            <AppText style={styles.statValue}>{streak.data?.streak ?? 0}</AppText>
            <AppText variant="tiny">day streak</AppText>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <AppText style={styles.statValue}>{cycle.data?.cycleLength ?? profile.avgCycleLength}</AppText>
            <AppText variant="tiny">day cycle</AppText>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <AppText style={styles.statValue}>₹{profile.dailyExtraBudget}</AppText>
            <AppText variant="tiny">a day</AppText>
          </View>
        </Card>
      </Enter>

      <Enter index={2} style={{ gap: space.sm }}>
        <AppText variant="tiny">your plan</AppText>
        <View style={styles.grid}>
          {settings.map((setting, index) => (
            <View key={setting.section} style={[styles.gridItem, index === settings.length - 1 && settings.length % 2 === 1 && { width: '100%' }]}>
              <SettingTile index={index} title={setting.title} value={setting.value} onPress={() => edit(setting.section)} />
            </View>
          ))}
        </View>
      </Enter>

      <Enter index={3} style={{ gap: space.sm }}>
        <AppText variant="tiny">account</AppText>
        <View>
          {/* Push reminders only reach the installed app, not the web build. */}
          {Platform.OS !== 'web' ? (
            <TextAction
              title={`Morning reminders · ${profile.remindersEnabled ? 'on' : 'off'}`}
              onPress={() => updateProfile.mutate({ remindersEnabled: !profile.remindersEnabled })}
            />
          ) : null}
          <TextAction title="Sign out" onPress={() => confirmAction('Sign out?', 'You can sign back in any time.', 'Sign out', signOut)} />
          <TextAction
            title={deleteAccount.isPending ? 'Deleting…' : 'Delete account'}
            danger
            onPress={() =>
              confirmAction('Delete your account?', 'This permanently removes your login, cycle history, logs and plans.', 'Delete', () =>
                deleteAccount.mutate(undefined, { onSuccess: signOut }),
              )
            }
          />
        </View>
        {deleteAccount.error ? <AppText variant="caption" color={colors.danger}>{deleteAccount.error.message}</AppText> : null}
      </Enter>

      <AppText variant="caption" style={{ textAlign: 'center' }}>Lifestyle support only, not medical advice.</AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: space.lg },
  avatar: { width: 96, height: 96, borderRadius: 48, backgroundColor: 'rgba(255,255,255,0.7)', borderWidth: 1, borderColor: colors.glassBorder, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.serifItalic, fontSize: 52, color: colors.primaryDeep },
  stats: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.lg },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: fonts.serif, fontSize: 32, lineHeight: 36, color: colors.ink },
  statDivider: { width: 1, height: 32, backgroundColor: colors.line },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -space.xs },
  gridItem: { width: '50%', padding: space.xs },
  tile: { minHeight: 118, borderRadius: radius.lg, padding: space.lg, justifyContent: 'space-between', backgroundColor: 'rgba(255,255,255,0.55)', borderWidth: 1, borderColor: colors.glassBorder },
  tileNumeral: { fontFamily: fonts.serifItalic, fontSize: 18, color: colors.primary },
  textAction: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.line },
});
