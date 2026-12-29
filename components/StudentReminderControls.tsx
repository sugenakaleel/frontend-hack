import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Platform, View } from 'react-native';
import { AppText, FilterChip, SecondaryButton } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { studentReminders as service } from '@/services/studentReminders';
import { reviewKey } from '@/services/studentReminderCore';

export function ReminderSettings({ owner }: { owner: string }) {
  const state = useSyncExternalStore(service.subscribe, service.snapshot, service.snapshot);
  const { isRTL: ar, rowDirection } = useAppLocale();
  const web = Platform.OS === 'web';
  return <View style={{ gap: 10 }}>
    <AppText variant="subtitle" weight="700">{ar ? 'تذكيرات هذا الجهاز' : 'Reminders on this device'}</AppText>
    {web && <AppText variant="caption" muted>{ar ? 'اترك علامة التبويب مفتوحة وأنت مسجّل الدخول. قد تتأخر التنبيهات أو تفوتك إذا علّق المتصفح الصفحة، ولا تعمل بعد إغلاقها.' : 'Keep this tab open and signed in. Alerts may be delayed or missed if the browser suspends the tab. They do not run after it closes.'}</AppText>}
    {state.failed && <SecondaryButton label={ar ? 'تعذّر تحديث التذكيرات. أعد المحاولة' : 'Could not update reminders. Retry'} onPress={() => void service.refresh()} />}
    {state.ready && state.owner === owner && <>
      <AppText>{ar ? 'ذكّرني قبل موعد التقديم للفرص المحفوظة' : 'Remind me before saved opportunity deadlines'}</AppText>
      <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', gap: 6 }}>
        {([0, 1, 3, 7] as const).map(days => <FilterChip key={days} label={days === 0 ? (ar ? 'إيقاف' : 'Off') : (ar ? `قبل ${days} يوم` : `${days} day${days === 1 ? '' : 's'} before`)} selected={state.plan.lead === days} onPress={() => void service.setLead(owner, days)} />)}
      </View>
      {state.plan.lead !== 0 && <AppText variant="caption" muted>{state.deadlineOffline ? (ar ? 'تعذّر تحديث المواعيد. ستبقى المواعيد المحفوظة حتى الاتصال مجددًا.' : 'Deadlines could not be refreshed. Existing dates are kept until the next sync.') : (ar ? 'للمواعيد المتاحة فقط. التذكير للتاريخ بلا وقت عند 9 صباحاً بتوقيت الإمارات.' : 'Only known deadlines are scheduled. Date-only reminders use 9 AM UAE time.')}</AppText>}
      <AppText>{ar ? 'تنبيهات مراجعة الدروس المجدولة' : 'Alerts for scheduled lesson reviews'}</AppText>
      <View style={{ flexDirection: rowDirection, gap: 6 }}>{[false, true].map(on => <FilterChip key={String(on)} label={on ? (ar ? 'تشغيل' : 'On') : (ar ? 'إيقاف' : 'Off')} selected={state.plan.reviewAlerts === on} onPress={() => void service.reviewAlerts(owner, on)} />)}</View>
      {web && !state.allowed && <AppText variant="caption" muted>{ar ? 'تحتاج التنبيهات إلى متصفح يدعم إشعارات الصفحة واتصال آمن وإذن من إعدادات الموقع. تظل مراجعات الدروس متاحة بدون إشعارات.' : 'Alerts require a secure page and a browser that supports page notifications. If blocked, allow notifications in site settings. Lesson reviews still work without alerts.'}</AppText>}
      {!web && !state.allowed && <AppText variant="caption" muted>{ar ? 'تتطلب التنبيهات إذن الإشعارات على جهاز مدعوم. إذا رُفض الإذن، فعّله من إعدادات الجهاز. تبقى المراجعات متاحة داخل التطبيق.' : 'Alerts require notification permission on a supported device. If denied, enable notifications in device settings. Reviews remain available in the app.'}</AppText>}
    </>}
  </View>;
}

export function ReviewControls({ owner, journey, topic }: { owner: string; journey: string; topic: string }) {
  const state = useSyncExternalStore(service.subscribe, service.snapshot, service.snapshot);
  const { isRTL: ar, localeTag } = useAppLocale();
  const key = reviewKey(journey, topic);
  const review = state.owner === owner ? state.plan.reviews[key] : undefined;
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!review || review.at <= now) return;
    const timer = setTimeout(() => tick(Date.now()), Math.min(Math.max(0, review.at - Date.now() + 1), 2_147_483_647));
    return () => clearTimeout(timer);
  }, [review, now]);
  if (!state.ready || state.owner !== owner) return null;
  if (!review) return <SecondaryButton compact label={ar ? 'جدولة مراجعة غداً' : 'Schedule review for tomorrow'} onPress={() => void service.review(owner, key, 'start')} />;
  const due = review.at <= now;
  return <View style={{ gap: 6 }}>
    <AppText variant="bodySmall">{due ? (ar ? 'حان موعد المراجعة' : 'Review due') : (ar ? 'المراجعة التالية' : 'Next review')}: {new Date(review.at).toLocaleString(localeTag)}</AppText>
    {due && <SecondaryButton compact label={ar ? 'راجعت الدرس · جدولة المراجعة التالية' : 'Mark reviewed and schedule next review'} onPress={() => void service.review(owner, key, 'complete')} />}
    <SecondaryButton compact label={ar ? 'إلغاء جدول المراجعة' : 'Stop review schedule'} onPress={() => void service.review(owner, key, 'remove')} />
  </View>;
}
