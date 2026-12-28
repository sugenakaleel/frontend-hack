import type { AlertButton } from 'react-native';

export const workspaceAlert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    const prompt = [title, message].filter(Boolean).join('\n\n');
    const action = buttons?.find(button => button.style !== 'cancel');
    if (!action) {
      window.alert(prompt);
    } else if (window.confirm(prompt)) {
      action.onPress?.();
    } else {
      buttons?.find(button => button.style === 'cancel')?.onPress?.();
    }
  },
};
