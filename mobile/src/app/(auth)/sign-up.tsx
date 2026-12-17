import { useState } from 'react';
import { AuthShell, FormMessage, switchTo } from '@/components/AuthShell';
import { CheckInbox } from '@/components/CheckInbox';
import { Screen } from '@/components/Screen';
import { Button, Field } from '@/components/ui';
import { friendlyAuthError, signIn, signUp } from '@/lib/auth';

const MIN_PASSWORD_LENGTH = 8;

export default function SignUpScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [codeSent, setCodeSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError(null);
    if (password.length < MIN_PASSWORD_LENGTH) return setError(`Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`);
    setLoading(true);
    try {
      await signUp({ name: name.trim(), email: email.trim(), password });
      setCodeSent(true);
    } catch (authError) {
      setError(friendlyAuthError(authError));
    }
    setLoading(false);
  };

  if (codeSent) {
    return (
      <Screen back>
        {/* Once the code is accepted she is signed straight in with the password she just chose. */}
        <CheckInbox email={email.trim()} onConfirmed={() => signIn(email.trim(), password)} />
      </Screen>
    );
  }

  return (
    <AuthShell
      eyebrow="free & private"
      title="Let’s begin,"
      accent="gently."
      footerText="Already have an account?"
      footerLink="Sign in"
      onFooterPress={switchTo('/sign-in')}
    >
      <Field label="Name" icon="person-outline" value={name} onChangeText={setName} placeholder="Priya" autoComplete="name" textContentType="name" />
      <Field label="Email" icon="mail-outline" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
      <Field label="Password" icon="lock-closed-outline" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry autoComplete="new-password" textContentType="newPassword" />
      <FormMessage tone="error" message={error} />
      <Button title="Create account" icon="arrow-forward" onPress={submit} loading={loading} disabled={!name.trim() || !email || !password} />
    </AuthShell>
  );
}
