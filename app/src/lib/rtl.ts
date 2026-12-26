import { I18nManager, Platform } from 'react-native';

/** Direction is declared once: here, on the root View in app/_layout.tsx, and in app.json for native builds. */
export function enforceRtl(): void {
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') { document.documentElement.dir = 'rtl'; document.documentElement.lang = 'he'; }
    return;
  }
  if (!I18nManager.isRTL) { try { I18nManager.allowRTL(true); I18nManager.forceRTL(true); } catch { /* the root View still applies */ } }
}
