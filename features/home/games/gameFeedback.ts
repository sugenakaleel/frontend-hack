import { Platform, Vibration } from 'react-native';

export function triggerGameFeedback(
  enabled: boolean,
  kind: 'tap' | 'pop' | 'win' | 'hit',
): void {
  if (!enabled || Platform.OS === 'web') return;
  try {
    if (kind === 'tap') Vibration.vibrate(12);
    else if (kind === 'pop') Vibration.vibrate(22);
    else if (kind === 'hit') Vibration.vibrate([0, 35, 30, 35]);
    else if (kind === 'win') Vibration.vibrate([0, 25, 30, 45]);
  } catch {
    // Ignore unsupported vibration environments
  }
}
