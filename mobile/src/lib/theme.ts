import type { CyclePhase } from './types';

export const colors = {
  background: '#F8F3EF',
  surface: '#FFFFFF',
  glass: 'rgba(255, 255, 255, 0.62)',
  glassStrong: 'rgba(255, 255, 255, 0.82)',
  glassBorder: 'rgba(255, 255, 255, 0.9)',
  surfaceAlt: '#F1EAE6',
  ink: '#2B2230',
  inkSoft: '#5E5463',
  muted: '#9A8F9C',
  line: 'rgba(43, 34, 48, 0.08)',

  primary: '#B9607E',
  primaryDeep: '#93435F',
  primarySoft: '#F3DDE4',

  blush: '#EFC7D3',
  peach: '#F4C9B0',
  lavender: '#CFC3EC',
  sage: '#BCD3C5',
  sky: '#C7D9EC',
  butter: '#F2DFB0',

  lilac: '#8D7BC2',
  lilacSoft: '#ECE6F8',
  mint: '#5E9479',
  mintSoft: '#E3EEE7',
  peachDeep: '#C27650',
  peachSoft: '#FBEAE0',
  butterDeep: '#B08A2E',
  butterSoft: '#F8EFD6',
  skyDeep: '#5781AD',
  skySoft: '#E5EEF7',
  night: '#2E2740',

  danger: '#C2485C',
  dangerSoft: '#F8E1E4',
  white: '#FFFFFF',
  scrim: 'rgba(43, 34, 48, 0.35)',
};

export const fonts = {
  serif: 'InstrumentSerif_400Regular',
  serifItalic: 'InstrumentSerif_400Regular_Italic',
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semi: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
};

export const radius = { sm: 12, md: 18, lg: 26, xl: 34, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 22, xxl: 30 };

/** Bottom padding that keeps tab content clear of the floating tab bar. */
export const TAB_BAR_SPACE = 104;

export const softShadow = {
  shadowColor: '#6B4A5A',
  shadowOpacity: 0.08,
  shadowRadius: 24,
  shadowOffset: { width: 0, height: 10 },
  elevation: 2,
};

/** Each phase has an accent and the two aura colours painted behind its screens. */
export const phaseTheme: Record<CyclePhase, { label: string; color: string; soft: string; icon: string; mood: string; aura: [string, string, string] }> = {
  menstrual: { label: 'Menstrual', color: '#B9607E', soft: '#F3DDE4', icon: 'water-outline', mood: 'rest & replenish', aura: ['#EFC0CF', '#F4C9B0', '#E6D5F0'] },
  follicular: { label: 'Follicular', color: '#5E9479', soft: '#E3EEE7', icon: 'leaf-outline', mood: 'energy rising', aura: ['#C9E0D1', '#F3D9C4', '#D9D0F0'] },
  ovulation: { label: 'Ovulation', color: '#B08A2E', soft: '#F8EFD6', icon: 'sunny-outline', mood: 'your peak', aura: ['#F4DFAE', '#F4C9B0', '#EFC7D3'] },
  luteal: { label: 'Luteal', color: '#8D7BC2', soft: '#ECE6F8', icon: 'moon-outline', mood: 'slow & steady', aura: ['#D5C8F0', '#EFC7D3', '#C7D9EC'] },
  irregular: { label: 'Irregular', color: '#C27650', soft: '#FBEAE0', icon: 'pulse-outline', mood: 'steady your sugar', aura: ['#F4C9B0', '#EFC7D3', '#D5C8F0'] },
  unknown: { label: 'Not synced', color: '#9A8F9C', soft: '#F1EAE6', icon: 'sparkles-outline', mood: 'log your period', aura: ['#EFC7D3', '#D5C8F0', '#F4C9B0'] },
};

/** Winter mode cools the look: a frosty base, icy blobs (keeping one of the screen's own tint), bluish glass and a navy hero. */
export const winterTheme = {
  background: '#EDF2F8',
  aura: ['#B5CEEC', '#D0D2F2'] as const,
  glass: 'rgba(244, 248, 255, 0.7)',
  glassBorder: 'rgba(222, 234, 250, 0.95)',
  night: '#25324D',
  frost: '#CFE0F5',
  flake: '#A9C4E6',
};

export function winterAura(aura: [string, string, string]): [string, string, string] {
  return [winterTheme.aura[0], winterTheme.aura[1], aura[0]];
}
