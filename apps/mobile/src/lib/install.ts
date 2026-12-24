import { Platform } from 'react-native';

/** Whether the app was opened from the home screen, and not in a browser tab. */
export function isInstalled(): boolean {
  if (Platform.OS !== 'web') return true;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    // Older iPhones.
    (navigator as { standalone?: boolean }).standalone === true
  );
}

/** Phones where the web app can still be added to the home screen. null for the rest. */
export function getInstallTarget(): 'iphone' | 'android' | null {
  if (isInstalled()) return null;
  if (/iPhone|iPod/.test(navigator.userAgent)) return 'iphone';
  return /Android/.test(navigator.userAgent) ? 'android' : null;
}
