import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import InterviewerPortrait from './InterviewerPortrait';
import { AppText, PrimaryButton, SecondaryButton, StatusBadge } from '@/components/ui';
import { publicConfig } from '@/config/env';
import { useAppTheme } from '@/hooks/useAppTheme';
import { getPreparedFirebaseAuth } from '@/lib/firebaseAuth';
import { createReactNativeWebSocket, nativeLiveAudioEngineAdapter } from '@/services/liveAudioBridge';
import InterviewCallCamera from './InterviewCallCamera';
import { initialCallState, InterviewCallSession, interviewCallUrl } from './interviewCallSession';

interface Props { sessionId: string; ar: boolean; onExit: () => void; onCompleted: () => void }
const messages = {
  en: {
    title: 'AI interviewer', idle: 'Microphone and camera are off.', permission: 'Checking microphone permission…',
    connecting: 'Connecting to your interviewer…', listening: 'Listening to you', speaking: 'Interviewer speaking', muted: 'Your microphone is muted',
    denied: 'Microphone access was denied. Allow it in device settings to start the call.',
    unavailable: 'Live audio requires the native Masari mobile app.', error: 'Call disconnected. Start again to reconnect.',
    paused: 'Call paused. Start again when you’re ready.', completed: 'Interview complete',
    hint: 'Speak naturally. You can interrupt the interviewer. Your camera stays off unless you turn on the local preview.',
    start: 'Start voice call', mute: 'Mute microphone', unmute: 'Unmute microphone', hang: 'Hang up', back: 'Back to interview',
  },
  ar: {
    title: 'المحاور بالذكاء الاصطناعي', idle: 'الميكروفون والكاميرا مغلقان.', permission: 'جارٍ التحقق من إذن الميكروفون…',
    connecting: 'جارٍ الاتصال بالمحاور…', listening: 'المحاور يستمع إليك', speaking: 'المحاور يتحدث', muted: 'الميكروفون مكتوم',
    denied: 'لم يُسمح باستخدام الميكروفون. اسمح به من إعدادات الجهاز لبدء المكالمة.',
    unavailable: 'يتطلب الصوت المباشر تطبيق مساري على الهاتف.', error: 'انقطع الاتصال. ابدأ المكالمة من جديد.',
    paused: 'المكالمة متوقفة. ابدأ مجدداً عندما تكون جاهزاً.', completed: 'اكتملت المقابلة',
    hint: 'تحدث بشكل طبيعي. يمكنك مقاطعة المحاور. تبقى الكاميرا مغلقة ما لم تشغّل المعاينة المحلية.',
    start: 'بدء مكالمة صوتية', mute: 'كتم الميكروفون', unmute: 'تشغيل الميكروفون', hang: 'إنهاء المكالمة', back: 'العودة إلى المقابلة',
  },
};

export default function InterviewCall(props: Props) {
  return <CallView key={props.sessionId} {...props} />;
}

function CallView({ sessionId, ar, onExit, onCompleted }: Props) {
  const { colors } = useAppTheme();
  const t = messages[ar ? 'ar' : 'en'];
  const current = useRef<InterviewCallSession | null>(null);
  const complete = useRef(onCompleted);
  useEffect(() => { complete.current = onCompleted; }, [onCompleted]);
  const [state, setState] = useState(initialCallState);
  useEffect(() => {
    let mounted = true;
    const session = new InterviewCallSession({ audio: nativeLiveAudioEngineAdapter,
      token: async () => getPreparedFirebaseAuth()?.currentUser?.getIdToken(),
      connect: () => createReactNativeWebSocket(interviewCallUrl(publicConfig.apiBaseUrl, sessionId), {}),
      update: next => { if (mounted) setState(next); },
      completed: () => { if (mounted) { current.current = null; complete.current(); } },
    });
    current.current = session;
    const sub = AppState.addEventListener('change', value => { if (value === 'background') session.pause(); });
    return () => { mounted = false; current.current = null; sub.remove(); session.pause(); };
  }, [sessionId]);

  const leave = useCallback(() => {
    const session = current.current;
    if (!session) return;
    current.current = null; session.hangUp(); onExit();
  }, [onExit]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => { leave(); return true; });
    return () => back.remove();
  }, [leave]);

  const active = state.phase === 'live';
  const busy = state.phase === 'permission' || state.phase === 'connecting';
  const status = state.phase === 'live' ? (state.speaking ? t.speaking : state.muted ? t.muted : t.listening) : t[state.phase];
  const avatar = <InterviewerPortrait live={active} speaking={active && state.speaking}
    label={ar ? 'رسم توضيحي للمحاور بالذكاء الاصطناعي' : 'Illustrated portrait of the AI interviewer'} />;
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={[styles.page, { direction: ar ? 'rtl' : 'ltr' }]}>
      <View style={styles.badgeRow}>
        <StatusBadge
          tone={active ? (state.speaking ? 'violet' : 'success') : 'neutral'}
          icon={active ? 'radio-outline' : 'mic-outline'}
          label={t.title}
        />
      </View>
      {active ? <InterviewCallCamera sessionId={sessionId} ar={ar}>{avatar}</InterviewCallCamera> : avatar}
      <AppText variant="subtitle" weight="700" accessibilityLiveRegion="polite" style={styles.center}>{status}</AppText>
      {active && state.speaking && state.muted ? <AppText variant="caption" muted style={styles.center}>{t.muted}</AppText> : null}
      <AppText variant="bodySmall" muted style={styles.center}>{t.hint}</AppText>
      <View style={styles.actions}>
        {active ? (
          <SecondaryButton icon={state.muted ? 'mic-off' : 'mic'} label={state.muted ? t.unmute : t.mute} onPress={() => current.current?.toggleMute()} />
        ) : state.phase !== 'completed' ? (
          <PrimaryButton icon="call" label={t.start} loading={busy} disabled={state.phase === 'unavailable'} onPress={() => { if (AppState.currentState === 'active') void current.current?.start(); }} />
        ) : null}
        <SecondaryButton destructive={active} icon={active ? 'call' : 'close'} label={active || busy ? t.hang : t.back} onPress={leave} />
      </View>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 14 },
  badgeRow: { alignItems: 'center' },
  actions: { width: '100%', maxWidth: 340, gap: 10, marginTop: 6 },
  center: { textAlign: 'center', maxWidth: 340 },
});
