import { useState } from 'react';
import { AuthShell, FormMessage, switchTo } from '@/components/AuthShell';
import { CheckInbox } from '@/components/CheckInbox';
import { Screen } from '@/components/Screen';
import { Button, Field } from '@/components/ui';
import { friendlyAuthError, isUnconfirmed, resendCode, signIn } from '@/lib/auth';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);

  const signInNow = () => signIn(email.trim(), password);

  const submit = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInNow();
    } catch (authError) {
      // Signed up but never entered the code: send a fresh one and ask for it here.
      if (isUnconfirmed(authError)) {
        await resendCode(email.trim()).catch(() => {});
        setNeedsCode(true);
      } else {
        setError(friendlyAuthError(authError));
      }
    }
    setLoading(false);
  };

  if (needsCode) {
    return (
      <Screen back>
        <CheckInbox email={email.trim()} onConfirmed={signInNow} />
      </Screen>
    );
  }

  return (
    <AuthShell
      eyebrow="sign in"
      title="Welcome"
      accent="back."
      footerText="New here?"
      footerLink="Create an account"
      onFooterPress={switchTo('/sign-up')}
    >
      <Field label="Email" icon="mail-outline" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
      <Field label="Password" icon="lock-closed-outline" value={password} onChangeText={setPassword} placeholder="Your password" secureTextEntry autoComplete="current-password" textContentType="password" onSubmitEditing={submit} />
      <FormMessage tone="error" message={error} />
      <Button title="Sign in" icon="arrow-forward" onPress={submit} loading={loading} disabled={!email || !password} />
    </AuthShell>
  );
}
