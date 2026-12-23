import { Ionicons } from '@expo/vector-icons';
import { randomUUID } from 'expo-crypto';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, BackHandler, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, PrimaryButton, SecondaryButton, StatusBadge } from '@/components/ui';
import { publicConfig } from '@/config/env';
import { useAppTheme } from '@/hooks/useAppTheme';
import { getPreparedFirebaseAuth } from '@/lib/firebaseAuth';
import { apiClient } from '@/services/apiClient';
import { createReactNativeWebSocket, nativeLiveAudioEngineAdapter } from '@/services/liveAudioBridge';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';
import { GuidanceVoiceSession, initialVoiceState } from './guidanceVoiceSession';

const copy = {
  en: {
    title: 'Voice guidance', permission: 'Checking microphone permission…', connecting: 'Connecting to Masari…',
    listening: 'Listening · ask a career question', speaking: 'Masari is speaking', muted: 'Your microphone is muted',
    denied: 'Microphone permission was denied. Allow access in device settings, then try again.',
    unavailable: 'Live audio needs the Masari mobile app. You can continue in chat.',
    error: 'Voice connection interrupted. Reconnect or return to chat.', paused: 'Microphone off · call paused',
    saving: 'Saving your conversation…', unsaved: 'Your last turns could not be saved. Check your connection and retry.',
    mute: 'Mute microphone', unmute: 'Unmute microphone', retry: 'Reconnect', exit: 'Return to chat', retrySave: 'Retry saving',
    discard: 'Leave without saving', cancel: 'Stay here', you: 'You', agent: 'Masari', hint: 'Completed voice turns appear in this chat.',
  },
  ar: {
    title: 'التوجيه الصوتي', permission: 'جارٍ التحقق من إذن الميكروفون…', connecting: 'جارٍ الاتصال بمساري…',
    listening: 'أستمع إليك · اسأل عن مسارك المهني', speaking: 'مساري يتحدث', muted: 'الميكروفون مكتوم',
    denied: 'لم يُسمح باستخدام الميكروفون. اسمح بالوصول من إعدادات الجهاز ثم أعد المحاولة.',
    unavailable: 'يتطلب الصوت المباشر تطبيق مساري على الهاتف. يمكنك المتابعة في المحادثة.',
    error: 'انقطع الاتصال الصوتي. أعد الاتصال أو ارجع إلى المحادثة.', paused: 'الميكروفون مغلق · المكالمة متوقفة',
    saving: 'جارٍ حفظ المحادثة…', unsaved: 'تعذّر حفظ آخر تبادل. تحقق من الاتصال ثم أعد المحاولة.',
    mute: 'كتم الميكروفون', unmute: 'تشغيل الميكروفون', retry: 'إعادة الاتصال', exit: 'العودة إلى المحادثة', retrySave: 'إعادة محاولة الحفظ',
    discard: 'مغادرة دون حفظ', cancel: 'البقاء هنا', you: 'أنت', agent: 'مساري', hint: 'تظهر التبادلات الصوتية المكتملة في هذه المحادثة.',
  },
};

export default function GuidanceVoice({ threadId, language, onExit }: { threadId: string; language: string; onExit: () => void }) {
  const lang = language.startsWith('ar') ? 'ar' : 'en';
  const t = copy[lang];
  const { colors } = useAppTheme();
  const [state, setState] = useState(initialVoiceState);
  const current = useRef<GuidanceVoiceSession | null>(null);
  const exiting = useRef(false);
  useEffect(() => {
    let mounted = true;
    const path = `/api/v1/guidance/threads/${encodeURIComponent(threadId)}`;
    const session = new GuidanceVoiceSession({
      audio: nativeLiveAudioEngineAdapter, makeId: randomUUID,
      update: next => { if (mounted) setState(next); },
      persist: body => apiClient.request(`${path}/voice-turns`, { method: 'POST', body, appLanguage: lang }),
      connect: async () => {
        const token = await getPreparedFirebaseAuth()?.currentUser?.getIdToken();
        if (!token) throw new Error('Authentication required');
        const url = new URL(`${publicConfig.apiBaseUrl.replace(/\/+$/, '')}${path}/live`);
        if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Invalid API URL');
        url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
        url.searchParams.set('lang', lang);
        return createReactNativeWebSocket(url.toString(), { Authorization: `Bearer ${token}` });
      },
    });
    current.current = session;
    exiting.current = false;
    if (AppState.currentState !== 'background') void session.start();
    const sub = AppState.addEventListener('change', value => {
      if (!exiting.current && (value === 'background' || (value === 'inactive' && !session.awaitingPermission()))) session.pause();
    });
    return () => {
      mounted = false;
      current.current = null;
      sub.remove();
      void session.finish();
    };
  }, [lang, threadId]);

  const exit = useCallback(async () => {
    const session = current.current;
    if (exiting.current || !session) return;
    exiting.current = true;
    const saved = await session.finish();
    if (current.current !== session) return;
    if (saved) onExit(); else exiting.current = false;
  }, [onExit]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { void exit(); return true; });
    return () => sub.remove();
  }, [exit]);
  const active = state.status === 'listening';
  const busy = state.status === 'permission' || state.status === 'connecting' || state.status === 'saving';
  const status = active ? (state.speaking ? t.speaking : state.muted ? t.muted : t.listening) : t[state.status];
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={[styles.page, { direction: lang === 'ar' ? 'rtl' : 'ltr' }]}>
      <StatusBadge
        tone={active ? (state.speaking ? 'violet' : 'success') : 'neutral'}
        icon={state.speaking ? 'volume-high-outline' : active && !state.muted ? 'mic-outline' : 'mic-off-outline'}
        label={t.title}
      />
      <View style={[styles.orb, masariShadows.elevated, { backgroundColor: state.speaking ? masariColors.softLavender : colors.accentSoft, borderColor: active ? colors.accent : colors.border }]}>
        {busy ? <ActivityIndicator color={colors.accent} size="large" /> : <Ionicons name={state.speaking ? 'volume-high' : active && !state.muted ? 'mic' : 'mic-off'} size={48} color={state.speaking ? masariColors.violet : colors.accent} />}
      </View>
      <AppText variant="subtitle" weight="700" accessibilityLiveRegion="polite" style={styles.center}>{status}</AppText>
      <AppText variant="bodySmall" muted style={styles.center}>{t.hint}</AppText>
      {(state.user || state.assistant) ? (
        <View style={[styles.captions, masariShadows.card, { backgroundColor: colors.surface }]}>
          {state.user ? <AppText variant="bodySmall" muted>{t.you}: {state.user}</AppText> : null}
          {state.assistant ? <AppText variant="body">{t.agent}: {state.assistant}</AppText> : null}
        </View>
      ) : null}
      <View style={styles.actionsCol}>
        {active && <PrimaryButton icon={state.muted ? 'mic-outline' : 'mic-off-outline'} label={state.muted ? t.unmute : t.mute} onPress={() => current.current?.mute()} />}
        {['denied', 'error', 'paused'].includes(state.status) && <PrimaryButton icon="refresh-outline" label={t.retry} onPress={() => { void current.current?.start(); }} />}
        {state.status !== 'saving' && <SecondaryButton label={state.status === 'unsaved' ? t.retrySave : t.exit} onPress={() => { void exit(); }} />}
        {state.status === 'unsaved' && <SecondaryButton destructive label={t.discard} onPress={() => Alert.alert(t.discard, t.unsaved, [
          { text: t.cancel, style: 'cancel' }, { text: t.discard, style: 'destructive', onPress: onExit },
        ])} />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  orb: { width: 120, height: 120, borderRadius: 60, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  captions: { width: '100%', maxWidth: 440, gap: 10, borderRadius: masariRadii.lg, borderWidth: 1, borderColor: masariColors.border, padding: 16 },
  actionsCol: { width: '100%', maxWidth: 340, gap: 10, marginTop: 8 },
  center: { textAlign: 'center', maxWidth: 340 },
});
