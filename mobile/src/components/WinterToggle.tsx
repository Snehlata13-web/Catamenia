import { Ionicons } from '@expo/vector-icons';
import { StyleSheet } from 'react-native';
import { useMe, useUpdateProfile } from '@/hooks/useData';
import { colors, winterTheme } from '@/lib/theme';
import { PressableScale } from './ui';

/** Round snowflake switch for winter mode; the server re-plans today for it. */
export function WinterToggle() {
  const me = useMe();
  const updateProfile = useUpdateProfile();
  const on = updateProfile.isPending ? Boolean(updateProfile.variables?.winterMode) : Boolean(me.data?.profile.winterMode);
  return (
    <PressableScale
      accessibilityRole="switch"
      accessibilityState={{ checked: on, busy: updateProfile.isPending }}
      aria-checked={on}
      accessibilityLabel="Winter mode"
      disabled={!me.data || updateProfile.isPending}
      onPress={() => updateProfile.mutate({ winterMode: !on })}
      hitSlop={8}
      scaleTo={0.9}
      style={[styles.button, on && styles.on]}
    >
      <Ionicons name={on ? 'snow' : 'snow-outline'} size={19} color={on ? colors.white : colors.skyDeep} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassBorder },
  on: { backgroundColor: colors.skyDeep, borderColor: winterTheme.frost },
});
