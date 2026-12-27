import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { api, ApiError } from './api';
import type { DayMenu, MenuDayKey } from './types';

export type PhotoSource = 'camera' | 'library';

// Wide enough to read small menu text, small enough to upload quickly and stay under Bedrock's image limit.
const MAX_WIDTH = 1600;
const JPEG_QUALITY = 0.7;

/** Opens the camera or the photo library; null when she cancels or says no to access. */
export async function pickMenuPhoto(source: PhotoSource) {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new ApiError(0, 'Allow camera access in settings to take a menu photo.');
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.[0]) return null;
  return result.assets[0];
}

async function shrink(asset: ImagePicker.ImagePickerAsset) {
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > MAX_WIDTH) context.resize({ width: MAX_WIDTH, height: null });
  const image = await context.renderAsync();
  return (await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY })).uri;
}

/** Uploads the photo straight to S3 with a short-lived URL, then asks the API to read the menu from it. */
export async function scanMenuPhoto(asset: ImagePicker.ImagePickerAsset, day: MenuDayKey): Promise<Partial<Record<MenuDayKey, DayMenu>>> {
  const { key, uploadUrl, headers } = await api.scanUploadUrl('image/jpeg');
  const photo = await (await fetch(await shrink(asset))).blob();
  const upload = await fetch(uploadUrl, { method: 'PUT', headers, body: photo }).catch(() => null);
  if (!upload?.ok) throw new ApiError(0, 'The photo did not upload. Check your internet and try again.');
  return api.scanMenu(key, day);
}
