import { useState } from 'react';
import { Platform, View } from 'react-native';
import { ApiError } from '@/lib/api';
import { pickMenuPhoto, scanMenuPhoto, type PhotoSource } from '@/lib/menuScan';
import { colors, space } from '@/lib/theme';
import type { DayMenu, MenuDayKey } from '@/lib/types';
import { BottomSheet } from './BottomSheet';
import { AppText, Button, haptic } from './ui';

/** "Scan menu photo": camera or gallery, then the detected day menus fill the editors for review. */
export function MenuScanButton({
  day,
  onScanned,
}: {
  day: MenuDayKey;
  onScanned: (menus: Partial<Record<MenuDayKey, DayMenu>>) => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scan = async (source: PhotoSource) => {
    setChoosing(false);
    setError(null);
    try {
      const photo = await pickMenuPhoto(source);
      if (!photo) return;
      setScanning(true);
      onScanned(await scanMenuPhoto(photo, day));
      haptic('success');
    } catch (scanError) {
      setError(scanError instanceof ApiError ? scanError.message : 'Could not read this photo. Please try again.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <View style={{ gap: space.xs }}>
      <Button
        title={scanning ? 'Reading your menu…' : 'Scan menu photo'}
        icon="camera-outline"
        variant="soft"
        size="sm"
        loading={scanning}
        // The browser opens its own file picker (with a camera option on phones).
        onPress={() => (Platform.OS === 'web' ? scan('library') : setChoosing(true))}
      />
      {error ? <AppText variant="caption" color={colors.danger}>{error}</AppText> : null}
      <BottomSheet open={choosing} onClose={() => setChoosing(false)} eyebrow="menu photo" title="Scan your menu" icon="camera-outline">
        <Button title="Take a photo" icon="camera-outline" onPress={() => scan('camera')} />
        <Button title="Choose from gallery" icon="images-outline" variant="soft" onPress={() => scan('library')} />
      </BottomSheet>
    </View>
  );
}
