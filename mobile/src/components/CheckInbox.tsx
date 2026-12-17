import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, ZoomIn } from 'react-native-reanimated';
import { confirmSignUp, friendlyAuthError, resendCode } from '@/lib/auth';
import { colors, radius, space } from '@/lib/theme';
import { FormMessage } from './AuthShell';
import { AppText, Button, Field, haptic } from './ui';

const RESEND_COOLDOWN_SECONDS = 60;
const CODE_LENGTH = 6;

/** Where "open inbox" should go: Gmail's web inbox for Gmail users, the Mail app on iOS otherwise. */
function inboxUrl(email: string) {
  if (/@(gmail|googlemail)\.com$/i.test(email)) return 'https://mail.google.com/mail/u/0/#inbox';
  return Platform.OS === 'ios' ? 'message://' : null;
}

function Ripple({ delay }: { delay: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(delay, withRepeat(withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }), -1)));
  }, [delay, progress]);
  const style = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - progress.get()), transform: [{ scale: 0.7 + progress.get() * 0.8 }] }));
  return <Animated.View style={[styles.ripple, style]} />;
}

function Envelope() {
  const float = useSharedValue(0);
  useEffect(() => {
    float.set(withRepeat(withSequence(withTiming(-8, { duration: 1600, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.sin) })), -1));
  }, [float]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: float.get() }] }));
  return (
    <View style={styles.art}>
      <Ripple delay={0} />
      <Ripple delay={1300} />
      <Animated.View entering={ZoomIn.duration(500)} style={[styles.envelope, style]}>
        <Ionicons name="mail-open-outline" size={44} color={colors.primaryDeep} />
        <View style={styles.badge}>
          <Ionicons name="checkmark" size={14} color={colors.white} />
        </View>
      </Animated.View>
    </View>
  );
}

const enter = (delay: number) => FadeInDown.delay(delay).duration(600).easing(Easing.out(Easing.cubic));

/**
 * Shown after sign-up (or a sign-in before confirming) while Cognito waits for the 6-digit code it emailed.
 * `onConfirmed` runs once the code is accepted, e.g. to sign her straight in.
 */
export function CheckInbox({ email, onConfirmed }: { email: string; onConfirmed: () => Promise<void> }) {
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const openUrl = inboxUrl(email);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const resend = async () => {
    setResendState('sending');
    try {
      await resendCode(email);
      setResendState('sent');
      haptic('success');
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch {
      setResendState('error');
    }
  };

  const confirm = async () => {
    setError(null);
    setConfirming(true);
    try {
      await confirmSignUp(email, code.trim());
      haptic('success');
      await onConfirmed();
    } catch (confirmError) {
      setError(friendlyAuthError(confirmError));
      setConfirming(false);
    }
  };

  return (
    <View style={styles.root}>
      <Envelope />
      <Animated.View entering={enter(150)} style={{ alignItems: 'center', gap: space.sm }}>
        <AppText variant="tiny">one last step</AppText>
        <AppText variant="display" style={styles.title}>Check your{'\n'}<AppText variant="display" italic color={colors.primaryDeep} style={styles.title}>inbox.</AppText></AppText>
        <AppText variant="body" style={styles.center}>We’ve sent a 6-digit code to</AppText>
        <View style={styles.emailPill}>
          <AppText variant="label" numberOfLines={1}>{email}</AppText>
        </View>
        <AppText variant="caption" style={styles.center}>Can’t find it? Peek in spam or promotions.</AppText>
      </Animated.View>

      <Animated.View entering={enter(300)} style={styles.actions}>
        <Field
          icon="keypad-outline"
          value={code}
          onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, CODE_LENGTH))}
          placeholder="6-digit code"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          onSubmitEditing={confirm}
          style={code ? styles.code : undefined}
        />
        <FormMessage tone="error" message={error} />
        <Button title="Confirm and continue" icon="arrow-forward" onPress={confirm} loading={confirming} disabled={code.length !== CODE_LENGTH} />
        {openUrl ? <Button title="Open my inbox" variant="soft" onPress={() => Linking.openURL(openUrl)} /> : null}
        <Button
          title={resendState === 'sending' ? 'Sending…' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend the email'}
          variant="ghost"
          size="sm"
          disabled={cooldown > 0 || resendState === 'sending'}
          onPress={resend}
        />
        {resendState === 'sent' ? <AppText variant="caption" color={colors.mint} style={styles.center}>A fresh link is on its way.</AppText> : null}
        {resendState === 'error' ? <AppText variant="caption" color={colors.danger} style={styles.center}>Too many emails just now. Please try again in a few minutes.</AppText> : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: space.xl, paddingTop: space.lg },
  art: { width: 180, height: 180, alignItems: 'center', justifyContent: 'center' },
  ripple: { position: 'absolute', width: 170, height: 170, borderRadius: 85, borderWidth: 1, borderColor: colors.primary },
  envelope: { width: 108, height: 108, borderRadius: 54, backgroundColor: 'rgba(255,255,255,0.8)', borderWidth: 1, borderColor: colors.glassBorder, alignItems: 'center', justifyContent: 'center', shadowColor: '#6B4A5A', shadowOpacity: 0.15, shadowRadius: 24, shadowOffset: { width: 0, height: 12 } },
  badge: { position: 'absolute', top: 10, right: 10, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  title: { textAlign: 'center', fontSize: 48, lineHeight: 52 },
  center: { textAlign: 'center' },
  emailPill: { maxWidth: '100%', paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.7)', borderWidth: 1, borderColor: colors.glassBorder },
  actions: { alignSelf: 'stretch', gap: space.sm, marginTop: space.sm },
  code: { letterSpacing: 6, fontSize: 18 },
});
