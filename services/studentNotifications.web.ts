import { ownerPrefix, reminderMessage, type Alarm, type NotificationIO } from './studentReminderCore.ts';

const notificationAPI = () => typeof window !== 'undefined' && window.isSecureContext ? window.Notification : undefined;

export function createNotificationIO(currentOwner: () => string | null | undefined, onFailure: () => void): NotificationIO {
  const pending = new Map<string, { alarm: Alarm; timer: ReturnType<typeof setTimeout> }>();
  const shown = new Map<string, Notification>();
  const cancel = (id: string) => {
    clearTimeout(pending.get(id)?.timer);
    pending.delete(id);
  };
  const dismiss = (id: string) => {
    shown.get(id)?.close();
    shown.delete(id);
  };
  if (typeof window !== 'undefined') window.addEventListener('pagehide', () => {
    pending.forEach((_, id) => cancel(id));
    shown.forEach((_, id) => dismiss(id));
  });
  const permission = async (prompt: boolean) => {
    const api = notificationAPI();
    if (!api) return false;
    if (prompt && api.permission === 'default') return (await api.requestPermission()) === 'granted';
    return api.permission === 'granted';
  };
  return {
    permission, requestOnGesture: () => permission(true),
    pending: async () => Array.from(pending.values(), entry => entry.alarm),
    presented: async () => Array.from(shown.keys()),
    cancel: async id => cancel(id), dismiss: async id => dismiss(id),
    async schedule(alarm) {
      const { id, at } = alarm;
      cancel(id);
      const arm = () => {
        // Browser timers overflow at ~24.8 days; later review intervals reach 60 days.
        const timer = setTimeout(() => {
          if (pending.get(id)?.alarm !== alarm) return;
          pending.delete(id);
          const owner = currentOwner(), api = notificationAPI();
          if (!owner || !id.startsWith(ownerPrefix(owner)) || api?.permission !== 'granted') return;
          if (Date.now() < at) { arm(); return; }
          try {
            const { title, body } = reminderMessage(alarm);
            dismiss(id);
            const notification = new api(title, { body, tag: id });
            shown.set(id, notification);
            notification.onclose = () => { if (shown.get(id) === notification) shown.delete(id); };
            notification.onerror = () => { if (shown.get(id) === notification) { shown.delete(id); onFailure(); } };
          } catch { onFailure(); }
        }, Math.min(2_147_483_647, Math.max(0, at - Date.now())));
        pending.set(id, { alarm, timer });
      };
      arm();
    },
  };
}
