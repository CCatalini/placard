import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display/700Bold';
import { brandColors } from '@placard/shared';

/** Font files to load at startup. */
export const fontAssets = { Inter_400Regular, Inter_600SemiBold, PlayfairDisplay_700Bold };

// Each weight is its own family: use these instead of fontWeight.
export const fonts = {
  title: 'PlayfairDisplay_700Bold',
  body: 'Inter_400Regular',
  bodyStrong: 'Inter_600SemiBold',
} as const;

export const colors = { ...brandColors, white: '#FFFFFF' } as const;
