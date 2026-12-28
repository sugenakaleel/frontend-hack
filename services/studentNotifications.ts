import { Platform } from 'react-native';
import { ownerPrefix, reminderMessage, type NotificationIO } from './studentReminderCore';

const notifications = () => import('expo-notifications');
const native = Platform.OS === 'ios' || Platform.OS === 'android';
const channelId = 'student-reminders';
let handlerInstalled = false;
export const createNotificationIO = (currentOwner: () => string | null | undefined, _onFailure: () => void): NotificationIO => ({
  async permission(prompt) {
    if (!native) return false;
    const n = await notifications();
    if (!handlerInstalled) {
      n.setNotificationHandler({ handleNotification: async notification => {
        const owner = currentOwner();
        const show = !!owner && notification.request.identifier.startsWith(ownerPrefix(owner));
        return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: false, shouldSetBadge: false };
      } });
      handlerInstalled = true;
    }
    if (Platform.OS === 'android' && prompt) await n.setNotificationChannelAsync(channelId, { name: 'Student reminders', importance: n.AndroidImportance.DEFAULT });
    let p = await n.getPermissionsAsync();
    const allowed = () => p.granted || p.ios?.status === n.IosAuthorizationStatus.PROVISIONAL || p.ios?.status === n.IosAuthorizationStatus.EPHEMERAL;
    if (!allowed() && prompt && p.canAskAgain) p = await n.requestPermissionsAsync();
    return allowed();
  },
  async pending() {
    if (!native) return [];
    return (await (await notifications()).getAllScheduledNotificationsAsync()).map(r => ({ id: r.identifier, at: Number(r.content.data?.at), language: String(r.content.data?.language) }));
  },
  async presented() {
    return native ? (await (await notifications()).getPresentedNotificationsAsync()).map(n => n.request.identifier) : [];
  },
  async cancel(id) { await (await notifications()).cancelScheduledNotificationAsync(id); },
  async dismiss(id) { await (await notifications()).dismissNotificationAsync(id); },
  async schedule({ id, kind, at, language }) {
    const n = await notifications();
    await n.scheduleNotificationAsync({ identifier: id, content: { ...reminderMessage({ kind, language }), data: { at, language } }, trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: at, channelId } });
  },
});
