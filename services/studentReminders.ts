import AsyncStorage from '@react-native-async-storage/async-storage';
import { createNotificationIO } from './studentNotifications';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { StudentReminders, type Plan } from './studentReminderCore';

const storageKey = (owner: string) => `masari.student-reminders.v1.${encodeURIComponent(owner)}`;
export const studentReminders: StudentReminders = new StudentReminders({
  now: Date.now,
  language: () => usePreferencesStore.getState().appLanguage,
  async load(owner) {
    const stored = await AsyncStorage.getItem(storageKey(owner));
    return stored ? JSON.parse(stored) as Plan : null;
  },
  save: (owner, plan) => AsyncStorage.setItem(storageKey(owner), JSON.stringify(plan)),
  ...createNotificationIO(() => studentReminders.snapshot().owner, () => studentReminders.deliveryFailed()),
});
