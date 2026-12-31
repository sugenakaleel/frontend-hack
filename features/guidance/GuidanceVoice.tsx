import { Ionicons } from '@expo/vector-icons';
import { randomUUID } from 'expo-crypto';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { workspaceAlert as Alert } from '@/lib/workspaceAlert';

import { AppText, PrimaryButton, SecondaryButton, TouchTarget } from '@/components/ui';
import { publicConfig } from '@/config/env';
import { useAppTheme } from '@/hooks/useAppTheme';
import { getPreparedFirebaseAuth } from '@/lib/firebaseAuth';
import { apiClient } from '@/services/apiClient';
import { createReactNativeWebSocket, nativeLiveAudioEngineAdapter } from '@/services/liveAudioBridge';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';
import { GuidanceVoiceSession, initialVoiceState } from './guidanceVoiceSession';

const copy = {
  en: {
    title: 'Voice guidance', permission: 'Checking microphone permission…', connecting: 'Connecting to TawteenPro…',
    listening: 'Listening · ask a career question', speaking: 'TawteenPro is speaking', muted: 'Your microphone is muted',
    denied: 'Microphone permission was denied. Allow access in device settings, then try again.',
    unavailable: 'Live audio needs the TawteenPro mobile app. You can continue in chat.',
    error: 'Voice connection interrupted. Reconnect or return to chat.', paused: 'Microphone off · call paused',
    saving: 'Saving your conversation…', unsaved: 'Your last turns could not be saved. Check your connection and retry.',
    mute: 'Mute microphone', unmute: 'Unmute microphone', retry: 'Reconnect', exit: 'Return to chat', retrySave: 'Retry saving',
    discard: 'Leave without saving', cancel: 'Stay here', you: 'You', agent: 'TawteenPro', hint: 'Completed voice turns appear in this chat.',
  },
  ar: {
    title: 'التوجيه الصوتي', permission: 'جارٍ التحقق من إذن الميكروفون…', connecting: 'جارٍ الاتصال بTawteenPro…',
    listening: 'أستمع إليك · اسأل عن مسارك المهني', speaking: 'TawteenPro يتحدث', muted: 'الميكروفون مكتوم',
    denied: 'لم يُسمح باستخدام الميكروفون. اسمح بالوصول من إعدادات الجهاز ثم أعد المحاولة.',
    unavailable: 'يتطلب الصوت المباشر تطبيق TawteenPro على الهاتف. يمكنك المتابعة في المحادثة.',
    error: 'انقطع الاتصال الصوتي. أعد الاتصال أو ارجع إلى المحادثة.', paused: 'الميكروفون مغلق · المكالمة متوقفة',
    saving: 'جارٍ حفظ المحادثة…', unsaved: 'تعذّر حفظ آخر جزء من المحادثة. تحقق من الاتصال ثم أعد المحاولة.',
    mute: 'كتم الميكروفون', unmute: 'تشغيل الميكروفون', retry: 'إعادة الاتصال', exit: 'العودة إلى المحادثة', retrySave: 'إعادة محاولة الحفظ',
    discard: 'مغادرة دون حفظ', cancel: 'البقاء هنا', you: 'أنت', agent: 'TawteenPro', hint: 'يظهر نص المكالمة في هذه المحادثة.',
  },
};

export default function GuidanceVoice({ threadId, language, onExit }: { threadId: string; language: string; onExit: (typeMessage?: boolean) => void }) {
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

  const exit = useCallback(async (typeMessage = false) => {
    const session = current.current;
    if (exiting.current || !session) return;
    exiting.current = true;
    const saved = await session.finish();
    if (current.current !== session) return;
    if (saved) onExit(typeMessage); else exiting.current = false;
  }, [onExit]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { void exit(); return true; });
    return () => sub.remove();
  }, [exit]);
  const active = state.status === 'listening';
  const busy = state.status === 'permission' || state.status === 'connecting' || state.status === 'saving';
  const status = active ? (state.speaking ? t.speaking : state.muted ? t.muted : t.listening) : t[state.status];
  return (
    <View style={[styles.screen, { direction: lang === 'ar' ? 'rtl' : 'ltr' }]}>
    <ScrollView contentContainerStyle={styles.page}>
      <AppText variant="caption" accessibilityRole="header" style={styles.center}>{t.title}</AppText>
      <View style={[styles.orb, { backgroundColor: state.speaking ? '#8eafff' : active && !state.muted ? '#557fdd' : '#666e86' }]}>
        {busy ? <ActivityIndicator color="white" size="large" /> : <Ionicons name={state.speaking ? 'volume-high' : active && !state.muted ? 'pulse' : 'mic-off'} size={38} color="white" />}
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
        {['denied', 'error', 'paused'].includes(state.status) && <PrimaryButton icon="refresh-outline" label={t.retry} onPress={() => { void current.current?.start(); }} />}
        {state.status === 'unsaved' && <SecondaryButton label={t.retrySave} onPress={() => { void exit(); }} />}
        {state.status === 'unsaved' && <SecondaryButton destructive label={t.discard} onPress={() => Alert.alert(t.discard, t.unsaved, [
          { text: t.cancel, style: 'cancel' }, { text: t.discard, style: 'destructive', onPress: onExit },
        ])} />}
      </View>
    </ScrollView>
    <View style={styles.dock}>
      <TouchTarget accessibilityLabel={lang === 'ar' ? 'كتابة رسالة' : 'Type a message'}
        disabled={state.status === 'saving'} onPress={() => { void exit(true); }} style={styles.typeButton}>
        <Ionicons name="chatbox-outline" size={19} color={masariColors.textPrimary} />
        <AppText style={styles.dockLabel}>{lang === 'ar' ? 'كتابة' : 'Type'}</AppText>
      </TouchTarget>
      <TouchTarget accessibilityLabel={state.muted ? t.unmute : t.mute} disabled={!active} onPress={() => current.current?.mute()}>
        <Ionicons name={state.muted || !active ? 'mic-off-outline' : 'mic-outline'} size={22} color={masariColors.textPrimary} />
      </TouchTarget>
      <TouchTarget accessibilityLabel={t.exit} disabled={state.status === 'saving'} onPress={() => { void exit(); }} style={styles.close}>
        <Ionicons name="close" size={22} color="white" />
      </TouchTarget>
    </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: masariColors.background },
  dock: { marginHorizontal: 16, marginVertical: 8, padding: 4, borderRadius: 30, flexDirection: 'row', alignItems: 'center', backgroundColor: masariColors.surface, borderWidth: 1, borderColor: masariColors.borderStrong },
  typeButton: { flex: 1, flexDirection: 'row', gap: 10, justifyContent: 'flex-start', paddingHorizontal: 14 },
  dockLabel: { color: masariColors.textPrimary },
  close: { borderRadius: 24, backgroundColor: '#3268c9' },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  orb: { width: 120, height: 120, borderRadius: 60, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  captions: { width: '100%', maxWidth: 440, gap: 10, borderRadius: masariRadii.lg, borderWidth: 1, borderColor: masariColors.border, padding: 16 },
  actionsCol: { width: '100%', maxWidth: 340, gap: 10, marginTop: 8 },
  center: { textAlign: 'center', maxWidth: 340, color: masariColors.textPrimary },
});
