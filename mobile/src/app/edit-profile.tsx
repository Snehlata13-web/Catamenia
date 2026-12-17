import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import {
  AboutSection,
  BudgetSection,
  CycleLengthSection,
  FoodSection,
  HealthSection,
  WorkoutSection,
  cleanDraft,
  type ProfileDraft,
  type ProfileSectionKey,
} from '@/components/ProfileSections';
import { Screen } from '@/components/Screen';
import { AppText, Button, haptic, LoadingView } from '@/components/ui';
import { useMe, useUpdateProfile } from '@/hooks/useData';
import { colors, space } from '@/lib/theme';

const SECTIONS: Record<ProfileSectionKey, { title: string; Component: typeof HealthSection }> = {
  health: { title: 'How you feel', Component: HealthSection },
  cycle: { title: 'Your cycle', Component: CycleLengthSection },
  food: { title: 'Your food', Component: FoodSection },
  budget: { title: 'Daily budget', Component: BudgetSection },
  workout: { title: 'Movement', Component: WorkoutSection },
  about: { title: 'About you', Component: AboutSection },
};

export default function EditProfileScreen() {
  const { section = 'health' } = useLocalSearchParams<{ section?: ProfileSectionKey }>();
  const me = useMe();
  const updateProfile = useUpdateProfile();
  const [draft, setDraft] = useState<ProfileDraft>(() => ({ ...me.data?.profile }));
  const key = SECTIONS[section] ? section : 'health';
  const config = SECTIONS[key];

  if (!me.data) return <LoadingView />;

  const save = () =>
    updateProfile.mutate(cleanDraft(draft), {
      onSuccess: () => {
        haptic('success');
        router.back();
      },
    });

  return (
    <Screen
      back
      eyebrow="edit"
      title={config.title}
      footer={
        <View style={{ gap: space.sm }}>
          {updateProfile.error ? <AppText variant="caption" color={colors.danger}>{updateProfile.error.message}</AppText> : null}
          <Button title="Save changes" icon="checkmark" onPress={save} loading={updateProfile.isPending} />
        </View>
      }
    >
      <Animated.View entering={FadeInDown.springify()}>
        <config.Component draft={draft} update={(changes) => setDraft((d) => ({ ...d, ...changes }))} />
      </Animated.View>
    </Screen>
  );
}
