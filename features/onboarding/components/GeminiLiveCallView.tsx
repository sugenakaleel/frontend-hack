import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  AppState,
  Image,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppIconSource from '@/assets/icon.png';
import { AppText, PrimaryButton, TouchTarget } from '@/components/ui';
import { FluidIridescentBackdrop } from '@/features/onboarding/components/FluidIridescentBackdrop';
import { useAppLocale } from '@/hooks/useAppLocale';
import {
  type GeminiLiveCallController,
  type GeminiLiveCallSnapshot,
  type LiveAgentUiActionEvent,
} from '@/services/geminiLiveCallClient';
import { createRuntimeGeminiLiveCallController } from '@/services/liveAudioBridge';
import { onboardingApi } from '@/services/onboardingApi';
import { loginScreenPalette } from '@/styles/tokens';
import type { LiveAssistantMode, MasariStudentProfile } from '@/types/onboarding';

export interface GeminiLiveCallViewProps {
  readonly mode: LiveAssistantMode;
  readonly autoStart?: boolean;
  readonly initialProfile?: MasariStudentProfile | null;
  readonly topBarSlot?: React.ReactNode;
  readonly onProfileUpdated: (profile: MasariStudentProfile) => void;
  readonly onEndToManualOrClose: (latestProfile: MasariStudentProfile | null) => void;
  readonly onOnboardingCompleted?: (profile: MasariStudentProfile) => void;
  readonly onPhotoActionRequested?: (event: LiveAgentUiActionEvent) => void;
}

const BAR_WEIGHTS = [0.46, 0.78, 1.0, 0.82, 0.5] as const;

export function GeminiLiveCallView({
  mode,
  autoStart = true,
  initialProfile = null,
  topBarSlot,
  onProfileUpdated,
  onEndToManualOrClose,
  onOnboardingCompleted,
  onPhotoActionRequested,
}: GeminiLiveCallViewProps): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const [backgroundPaused, setBackgroundPaused] = useState(false);

  const callbacksRef = useRef({
    mode,
    onProfileUpdated,
    onOnboardingCompleted,
    onPhotoActionRequested,
  });

  useEffect(() => {
    callbacksRef.current = {
      mode,
      onProfileUpdated,
      onOnboardingCompleted,
      onPhotoActionRequested,
    };
  }, [mode, onOnboardingCompleted, onPhotoActionRequested, onProfileUpdated]);

  const uiActionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [controller] = useState<GeminiLiveCallController>(() =>
    createRuntimeGeminiLiveCallController({
      onProfilePersisted: (prof) => {
        callbacksRef.current.onProfileUpdated(prof);
      },
      onOnboardingCompletedEvent: (prof) => {
        if (
          callbacksRef.current.mode === 'onboarding' &&
          callbacksRef.current.onOnboardingCompleted
        ) {
          void controller.endCall().finally(() => {
            callbacksRef.current.onOnboardingCompleted?.(prof);
          });
        }
      },
      onUiAction: (evt) => {
        if (uiActionTimerRef.current !== null) {
          clearTimeout(uiActionTimerRef.current);
        }
        // Let the student hear Masari's brief confirmation before releasing mic/speaker and opening camera
        uiActionTimerRef.current = setTimeout(() => {
          uiActionTimerRef.current = null;
          void controller.endCall().finally(() => {
            if (callbacksRef.current.onPhotoActionRequested) {
              callbacksRef.current.onPhotoActionRequested(evt);
            } else if (
              evt.profile?.onboarding_completed &&
              callbacksRef.current.onOnboardingCompleted
            ) {
              callbacksRef.current.onOnboardingCompleted(evt.profile);
            }
          });
        }, 1400);
      },
    }),
  );

  const [snap, setSnap] = useState<GeminiLiveCallSnapshot>(() =>
    controller.getSnapshot(),
  );
  const captionsScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(
    null,
  );

  useEffect(() => {
    const unsub = controller.subscribe(setSnap);
    if (autoStart && Platform.OS !== 'web') {
      void controller.startCall({
        mode,
        preferredLanguage: locale.language,
      });
    }
    return () => {
      if (uiActionTimerRef.current !== null) {
        clearTimeout(uiActionTimerRef.current);
        uiActionTimerRef.current = null;
      }
      unsub();
      void controller.endCall();
    };
  }, [autoStart, controller, locale.language, mode]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        const cur = controller.getSnapshot().status;
        if (
          cur === 'connected' ||
          cur === 'connecting' ||
          cur === 'reconnecting'
        ) {
          setBackgroundPaused(true);
          void controller.endCall();
        }
      }
    });
    return () => {
      sub.remove();
    };
  }, [controller]);

  const handleRetryCall = useCallback(() => {
    setBackgroundPaused(false);
    void controller.startCall({
      mode,
      preferredLanguage: locale.language,
      isReconnect: true,
    });
  }, [controller, locale.language, mode]);

  const [isEndingCall, setIsEndingCall] = useState(false);

  const handleEndCall = useCallback(async () => {
    if (isEndingCall) {
      return;
    }
    setIsEndingCall(true);
    try {
      const wsFinalProfile = await controller.endCall();
      const authoritative = await onboardingApi.getProfile().catch(() => null);
      onEndToManualOrClose(
        authoritative?.profile ?? wsFinalProfile ?? initialProfile,
      );
    } finally {
      setIsEndingCall(false);
    }
  }, [controller, initialProfile, isEndingCall, onEndToManualOrClose]);

  const hasErrorOrInterruption =
    backgroundPaused ||
    snap.status === 'error' ||
    snap.status === 'permission_denied';

  const isConnecting =
    !backgroundPaused &&
    (snap.status === 'idle' ||
      snap.status === 'requesting_permission' ||
      snap.status === 'connecting' ||
      snap.status === 'reconnecting');

  const statusInfo = useMemo(() => {
    if (backgroundPaused) {
      return {
        label: t('onboarding.statusError'),
        dotColor: '#D97706',
        bgColor: 'rgba(255, 251, 235, 0.92)',
      };
    }
    switch (snap.status) {
      case 'idle':
      case 'requesting_permission':
      case 'connecting':
        return {
          label: t('onboarding.statusConnecting'),
          dotColor: '#2563EB',
          bgColor: 'rgba(255, 255, 255, 0.88)',
        };
      case 'reconnecting':
        return {
          label: t('onboarding.statusReconnecting'),
          dotColor: '#2563EB',
          bgColor: 'rgba(255, 255, 255, 0.88)',
        };
      case 'permission_denied':
        return {
          label: t('onboarding.statusPermissionDenied'),
          dotColor: '#DC2626',
          bgColor: 'rgba(254, 242, 242, 0.94)',
        };
      case 'error':
        return {
          label: t('onboarding.statusError'),
          dotColor: '#DC2626',
          bgColor: 'rgba(254, 242, 242, 0.94)',
        };
      case 'connected':
        if (snap.isAgentSpeaking) {
          return {
            label: t('onboarding.statusAgentSpeaking'),
            dotColor: '#245C3A',
            bgColor: 'rgba(255, 255, 255, 0.92)',
          };
        }
        if (snap.isMuted) {
          return {
            label: t('onboarding.statusMuted'),
            dotColor: '#64748B',
            bgColor: 'rgba(248, 250, 252, 0.92)',
          };
        }
        return {
          label: t('onboarding.statusListening'),
          dotColor: '#16A34A',
          bgColor: 'rgba(255, 255, 255, 0.92)',
        };
      case 'ended':
      default:
        return {
          label: t('onboarding.statusConnecting'),
          dotColor: '#64748B',
          bgColor: 'rgba(255, 255, 255, 0.88)',
        };
    }
  }, [backgroundPaused, snap.isAgentSpeaking, snap.isMuted, snap.status, t]);

  const activeLevel =
    snap.status === 'connected'
      ? snap.isAgentSpeaking
        ? Math.max(0.28, snap.speakerLevel)
        : snap.isMuted
          ? 0.06
          : Math.max(0.14, snap.micLevel)
      : 0.08;

  const haloScale =
    snap.status === 'connected'
      ? Number((1 + Math.min(0.14, activeLevel * 0.16)).toFixed(3))
      : 1;

  const effectiveProfile = snap.latestProfile ?? initialProfile;
  const missingCount = effectiveProfile?.missing_mandatory_fields.length ?? null;
  const rowDir = locale.rowDirection;
  const isStudentSpeaking =
    snap.status === 'connected' &&
    !snap.isAgentSpeaking &&
    !snap.isMuted &&
    snap.micLevel > 0.045;

  const orbColors = hasErrorOrInterruption
    ? (['#FECACA', '#FBCFE8', '#FFE4E6'] as const)
    : snap.isMuted
      ? (['#E2E8F0', '#EDE9FE', '#F1F5F9'] as const)
      : snap.isAgentSpeaking
        ? (['#A5D8FF', '#DDD6FE', '#F9A8D4'] as const)
        : isStudentSpeaking
          ? (['#93C5FD', '#C4B5FD', '#FBCFE8'] as const)
          : (['#BAE6FD', '#E9D5FF', '#FBCFE8'] as const);

  const orbIconName: keyof typeof Ionicons.glyphMap = hasErrorOrInterruption
    ? 'alert-circle-outline'
    : snap.isAgentSpeaking
      ? 'volume-high'
      : snap.isMuted
        ? 'mic-off'
        : 'mic';

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={styles.safeRoot}>
      <FluidIridescentBackdrop />

      <View style={styles.root}>
        {topBarSlot ? (
          <View style={styles.topSlotWrap}>{topBarSlot}</View>
        ) : (
          <View style={[styles.fallbackBrandRow, { flexDirection: rowDir }]}>
            <View style={[styles.compactBrandBadge, { flexDirection: rowDir }]}>
              <Image
                source={AppIconSource}
                resizeMode="contain"
                style={styles.compactBrandIcon}
              />
              <AppText
                variant="bodySmall"
                weight="700"
                style={styles.compactBrandText}>
                {t('onboarding.brandName')}
              </AppText>
            </View>
          </View>
        )}

        {/* Voice Presence Hero: Luminous Pastel Blue/Pink Iridescent Orb + Live Status */}
        <View style={styles.heroSection}>
          <View
            style={[
              styles.orbOuterHalo,
              { transform: [{ scale: haloScale }] },
            ]}>
            <View style={styles.orbShell}>
              <LinearGradient
                colors={orbColors}
                start={{ x: 0.12, y: 0.08 }}
                end={{ x: 0.88, y: 0.92 }}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.orbSpecularHighlight} />
              <View style={styles.orbCenterBadge}>
                <Ionicons
                  name={orbIconName}
                  size={24}
                  color={
                    hasErrorOrInterruption
                      ? '#DC2626'
                      : loginScreenPalette.primaryGreen
                  }
                />
              </View>
            </View>
          </View>

          <AppText
            variant="heading"
            weight="700"
            accessibilityRole="header"
            style={styles.agentTitle}>
            {t('onboarding.agentName')}
          </AppText>

          <View
            accessible
            accessibilityRole="text"
            style={[
              styles.statusPill,
              { backgroundColor: statusInfo.bgColor, flexDirection: rowDir },
            ]}>
            {Platform.OS === 'web' && snap.status === 'idle' ? <PrimaryButton label={locale.language === 'ar' ? 'بدء المكالمة الصوتية' : 'Start voice call'} onPress={handleRetryCall} /> : isConnecting ? (
              <ActivityIndicator size="small" color={statusInfo.dotColor} />
            ) : (
              <View
                style={[styles.statusDot, { backgroundColor: statusInfo.dotColor }]}
              />
            )}
            <AppText
              variant="caption"
              weight="600"
              style={styles.statusLabelText}>
              {statusInfo.label}
            </AppText>

            {snap.status === 'connected' ? (
              <View style={styles.inlineWaveRow}>
                {BAR_WEIGHTS.map((weight, index) => {
                  const barHeight = Math.round(
                    7 + Math.min(1, activeLevel * weight * 1.35) * 13,
                  );
                  return (
                    <View
                      key={index}
                      style={[
                        styles.waveBar,
                        {
                          height: barHeight,
                          backgroundColor: snap.isAgentSpeaking
                            ? loginScreenPalette.primaryGreen
                            : snap.isMuted
                              ? '#94A3B8'
                              : '#2563EB',
                        },
                      ]}
                    />
                  );
                })}
              </View>
            ) : null}
          </View>

          {snap.lastSavedFields.length > 0 ? (
            <View style={[styles.savedToast, { flexDirection: rowDir }]}>
              <Ionicons name="checkmark-circle" size={15} color="#15803D" />
              <AppText
                variant="caption"
                weight="600"
                numberOfLines={1}
                style={styles.savedToastText}>
                {t('onboarding.lastSavedChip', {
                  fields: snap.lastSavedFields.join(', '),
                })}
              </AppText>
            </View>
          ) : mode === 'onboarding' && missingCount !== null ? (
            <AppText
              variant="caption"
              weight="600"
              style={styles.progressCaption}>
              {missingCount === 0
                ? t('onboarding.allRequiredReady')
                : t('onboarding.remainingRequiredCount', { count: missingCount })}
            </AppText>
          ) : null}
        </View>

        {/* Genuine Recoverable Error / Permission Banner */}
        {snap.status === 'permission_denied' ? (
          <View style={styles.alertCard}>
            <AppText variant="bodySmall" style={styles.alertText}>
              {t('onboarding.permissionDeniedBody')}
            </AppText>
            <View style={[styles.alertActions, { flexDirection: rowDir }]}>
              <TouchTarget
                accessibilityRole="button"
                accessibilityLabel={t('onboarding.openDeviceSettings')}
                onPress={() => {
                  void Linking.openSettings();
                }}
                style={styles.secondaryActionButton}>
                <AppText
                  variant="caption"
                  weight="600"
                  style={styles.secondaryActionText}>
                  {t('onboarding.openDeviceSettings')}
                </AppText>
              </TouchTarget>
              <TouchTarget
                accessibilityRole="button"
                accessibilityLabel={t('onboarding.retryCall')}
                onPress={handleRetryCall}
                style={styles.secondaryActionButton}>
                <AppText
                  variant="caption"
                  weight="700"
                  style={styles.retryActionText}>
                  {t('onboarding.retryCall')}
                </AppText>
              </TouchTarget>
              <TouchTarget
                accessibilityRole="button"
                accessibilityLabel={t('onboarding.completeManuallyButton')}
                onPress={() => {
                  onEndToManualOrClose(effectiveProfile);
                }}
                style={styles.primarySmallButton}>
                <AppText
                  variant="caption"
                  weight="700"
                  style={styles.primarySmallText}>
                  {t('onboarding.completeManuallyButton')}
                </AppText>
              </TouchTarget>
            </View>
          </View>
        ) : snap.status === 'error' || backgroundPaused ? (
          <View style={styles.alertCard}>
            <AppText variant="bodySmall" style={styles.alertText}>
              {backgroundPaused
                ? t('onboarding.backgroundPausedBody')
                : (snap.errorMessage ?? t('onboarding.statusError'))}
            </AppText>
            <View style={[styles.alertActions, { flexDirection: rowDir }]}>
              <TouchTarget
                accessibilityRole="button"
                accessibilityLabel={t('onboarding.completeManuallyButton')}
                onPress={() => {
                  onEndToManualOrClose(effectiveProfile);
                }}
                style={styles.secondaryActionButton}>
                <AppText
                  variant="caption"
                  weight="600"
                  style={styles.secondaryActionText}>
                  {t('onboarding.completeManuallyButton')}
                </AppText>
              </TouchTarget>
              <TouchTarget
                accessibilityRole="button"
                accessibilityLabel={t('onboarding.retryCall')}
                onPress={handleRetryCall}
                style={styles.primarySmallButton}>
                <AppText
                  variant="caption"
                  weight="700"
                  style={styles.primarySmallText}>
                  {t('onboarding.retryCall')}
                </AppText>
              </TouchTarget>
            </View>
          </View>
        ) : null}

        {/* Frosted Live Conversation Captions Surface (internal scroll only) */}
        <View style={styles.captionsCard}>
          <AppText variant="caption" weight="600" style={styles.captionsHeader}>
            {t('onboarding.liveCaptionsTitle')}
          </AppText>
          <ScrollView
            ref={captionsScrollRef}
            onContentSizeChange={() => {
              captionsScrollRef.current?.scrollToEnd({ animated: true });
            }}
            contentContainerStyle={styles.captionsScrollContent}
            showsVerticalScrollIndicator={false}>
            {snap.transcripts.length === 0 ? (
              <View style={styles.emptyCaptionsStack}>
                <AppText variant="bodySmall" style={styles.welcomeHintText}>
                  {mode === 'profile_update'
                    ? t('onboarding.voiceUpdateExplanation')
                    : t('onboarding.voiceWelcomeExplanation')}
                </AppText>
                <AppText variant="caption" style={styles.emptyCaptionSubtext}>
                  {t('onboarding.liveCaptionsEmpty')}
                </AppText>
              </View>
            ) : (
              snap.transcripts.map((entry) => {
                const isAgent = entry.speaker === 'agent';
                return (
                  <View
                    key={entry.id}
                    style={[
                      styles.captionBubble,
                      isAgent ? styles.agentBubble : styles.studentBubble,
                    ]}>
                    <AppText
                      variant="caption"
                      weight="700"
                      style={
                        isAgent
                          ? styles.agentSpeakerLabel
                          : styles.studentSpeakerLabel
                      }>
                      {isAgent
                        ? t('onboarding.speakerAgent')
                        : t('onboarding.speakerYou')}
                    </AppText>
                    <AppText variant="bodySmall" style={styles.captionBodyText}>
                      {entry.text}
                    </AppText>
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>

        {/* Bottom Call Dock: Readable Manual Alternative Notice + Balanced 3-Column Call Controls */}
        <View style={styles.bottomDockSection}>
          {mode === 'onboarding' ? (
            <AppText
              variant="caption"
              numberOfLines={3}
              style={styles.manualNoticeText}>
              {t('onboarding.voiceWelcomeExplanation')}
            </AppText>
          ) : null}

          <View style={[styles.callDockRow, { flexDirection: rowDir }]}>
            {/* Column 1: Microphone Mute / Unmute */}
            <View style={styles.dockColumn}>
              <TouchTarget
                accessibilityRole="button"
                accessibilityLabel={
                  snap.isMuted
                    ? t('onboarding.unmuteMic')
                    : t('onboarding.muteMic')
                }
                disabled={snap.status !== 'connected'}
                onPress={() => {
                  controller.toggleMute();
                }}
                style={[
                  styles.circleUtilityButton,
                  snap.isMuted ? styles.circleUtilityButtonActive : null,
                  snap.status !== 'connected' ? styles.controlDisabled : null,
                ]}>
                <Ionicons
                  name={snap.isMuted ? 'mic-off' : 'mic-outline'}
                  size={22}
                  color={loginScreenPalette.primaryGreen}
                />
              </TouchTarget>
              <AppText
                variant="caption"
                weight="600"
                numberOfLines={1}
                style={styles.dockButtonLabel}>
                {snap.isMuted
                  ? t('onboarding.dockMuted')
                  : t('onboarding.dockMute')}
              </AppText>
            </View>

            {/* Column 2: Prominent Red End Call Button */}
            <View style={styles.dockColumn}>
              <TouchTarget
                accessibilityRole="button"
                accessibilityLabel={
                  mode === 'profile_update'
                    ? t('onboarding.endUpdateCall')
                    : t('onboarding.endCallRedButton')
                }
                onPress={() => {
                  void handleEndCall();
                }}
                style={styles.redEndCallCircle}>
                <Ionicons
                  name="call"
                  size={26}
                  color="#FFFFFF"
                  style={styles.hangupIcon}
                />
              </TouchTarget>
              <AppText
                variant="caption"
                weight="700"
                numberOfLines={1}
                style={styles.endCallLabel}>
                {t('onboarding.endCallRedButton')}
              </AppText>
            </View>

            {/* Column 3: Speaker Mute / Unmute */}
            <View style={styles.dockColumn}>
              <TouchTarget
                accessibilityRole="button"
                accessibilityLabel={
                  snap.isSpeakerMuted
                    ? t('onboarding.unmuteSpeaker')
                    : t('onboarding.muteSpeaker')
                }
                disabled={snap.status !== 'connected'}
                onPress={() => {
                  controller.toggleSpeakerMute();
                }}
                style={[
                  styles.circleUtilityButton,
                  snap.isSpeakerMuted ? styles.circleUtilityButtonActive : null,
                  snap.status !== 'connected' ? styles.controlDisabled : null,
                ]}>
                <Ionicons
                  name={
                    snap.isSpeakerMuted
                      ? 'volume-mute'
                      : 'volume-high-outline'
                  }
                  size={22}
                  color={loginScreenPalette.primaryGreen}
                />
              </TouchTarget>
              <AppText
                variant="caption"
                weight="600"
                numberOfLines={1}
                style={styles.dockButtonLabel}>
                {snap.isSpeakerMuted
                  ? t('onboarding.dockSpeakerMuted')
                  : t('onboarding.dockSpeaker')}
              </AppText>
            </View>
          </View>

          {mode === 'onboarding' ? (
            <TouchTarget
              accessibilityRole="button"
              accessibilityLabel={t('onboarding.completeManuallyButton')}
              onPress={() => {
                void handleEndCall();
              }}
              style={styles.inlineManualLink}>
              <AppText
                variant="caption"
                weight="600"
                style={styles.inlineManualLinkText}>
                {t('onboarding.completeManuallyButton')}
              </AppText>
            </TouchTarget>
          ) : null}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: '#EEF5FF',
  },
  root: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 12,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  topSlotWrap: {
    width: '100%',
  },
  fallbackBrandRow: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  compactBrandBadge: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.96)',
  },
  compactBrandIcon: {
    width: 22,
    height: 22,
    borderRadius: 6,
  },
  compactBrandText: {
    color: loginScreenPalette.textPrimary,
  },
  heroSection: {
    alignItems: 'center',
    gap: 7,
    paddingTop: 4,
  },
  orbOuterHalo: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.48)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbShell: {
    width: 78,
    height: 78,
    borderRadius: 39,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbSpecularHighlight: {
    position: 'absolute',
    top: 8,
    left: 14,
    width: 34,
    height: 18,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.68)',
    transform: [{ rotate: '-20deg' }],
  },
  orbCenterBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  agentTitle: {
    fontSize: 20,
    lineHeight: 26,
    color: loginScreenPalette.textPrimary,
    textAlign: 'center',
  },
  statusPill: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.96)',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabelText: {
    color: loginScreenPalette.textPrimary,
  },
  inlineWaveRow: {
    flexDirection: 'row',
    height: 20,
    alignItems: 'center',
    gap: 3,
    marginLeft: 2,
  },
  waveBar: {
    width: 3.5,
    borderRadius: 2,
  },
  progressCaption: {
    color: loginScreenPalette.textSecondary,
    textAlign: 'center',
  },
  savedToast: {
    alignItems: 'center',
    gap: 6,
    maxWidth: '94%',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(220, 252, 231, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(187, 247, 208, 0.95)',
  },
  savedToastText: {
    color: '#166534',
  },
  alertCard: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 245, 245, 0.95)',
    borderWidth: 1,
    borderColor: '#FECDD3',
    gap: 10,
  },
  alertText: {
    color: '#881337',
    lineHeight: 19,
  },
  alertActions: {
    gap: 8,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  secondaryActionButton: {
    minHeight: 40,
    paddingHorizontal: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(203, 213, 225, 0.9)',
    backgroundColor: '#FFFFFF',
  },
  secondaryActionText: {
    color: loginScreenPalette.textPrimary,
  },
  retryActionText: {
    color: loginScreenPalette.primaryGreen,
  },
  primarySmallButton: {
    minHeight: 40,
    paddingHorizontal: 15,
    borderRadius: 12,
    backgroundColor: loginScreenPalette.primaryGreen,
  },
  primarySmallText: {
    color: '#FFFFFF',
  },
  captionsCard: {
    flex: 1,
    minHeight: 124,
    backgroundColor: 'rgba(255, 255, 255, 0.76)',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.96)',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
  },
  captionsHeader: {
    color: loginScreenPalette.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 11,
  },
  captionsScrollContent: {
    gap: 10,
    paddingBottom: 6,
  },
  emptyCaptionsStack: {
    gap: 8,
    paddingTop: 4,
  },
  welcomeHintText: {
    color: loginScreenPalette.textPrimary,
    lineHeight: 21,
  },
  emptyCaptionSubtext: {
    color: loginScreenPalette.textSecondary,
    lineHeight: 18,
  },
  captionBubble: {
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 15,
    gap: 3,
  },
  agentBubble: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(219, 234, 254, 0.95)',
  },
  studentBubble: {
    backgroundColor: 'rgba(240, 249, 255, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.95)',
  },
  agentSpeakerLabel: {
    color: loginScreenPalette.primaryGreen,
  },
  studentSpeakerLabel: {
    color: '#1E40AF',
  },
  captionBodyText: {
    color: loginScreenPalette.textPrimary,
    lineHeight: 20,
  },
  bottomDockSection: {
    gap: 8,
    paddingTop: 2,
  },
  manualNoticeText: {
    color: loginScreenPalette.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
    paddingHorizontal: 8,
  },
  callDockRow: {
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  dockColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  circleUtilityButton: {
    width: 54,
    height: 54,
    minWidth: 54,
    minHeight: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleUtilityButtonActive: {
    backgroundColor: '#EAF6EE',
    borderColor: '#B7E2C3',
  },
  controlDisabled: {
    opacity: 0.45,
  },
  redEndCallCircle: {
    width: 64,
    height: 64,
    minWidth: 64,
    minHeight: 64,
    borderRadius: 32,
    backgroundColor: '#DC2626',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hangupIcon: {
    transform: [{ rotate: '135deg' }],
  },
  dockButtonLabel: {
    color: loginScreenPalette.textSecondary,
    textAlign: 'center',
  },
  endCallLabel: {
    color: '#B91C1C',
    textAlign: 'center',
  },
  inlineManualLink: {
    minHeight: 34,
    alignSelf: 'center',
    paddingHorizontal: 14,
  },
  inlineManualLinkText: {
    color: loginScreenPalette.primaryGreen,
  },
});
