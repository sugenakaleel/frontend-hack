import { Ionicons } from '@expo/vector-icons';
import { Camera } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Switch,
  View,
} from 'react-native';

import {
  AppText,
  PrimaryButton,
  SecondaryButton,
  TouchTarget,
} from '@/components/ui';
import {
  MasariCustomCamera,
  type CapturedCameraAsset,
} from '@/features/onboarding/components/MasariCustomCamera';
import { useAppLocale } from '@/hooks/useAppLocale';
import { onboardingApi } from '@/services/onboardingApi';
import {
  classifyPhotoWorkflowError,
  type ClassifiedPhotoError,
} from '@/services/photoErrorClassifier';
import { masariColors, masariRadii } from '@/styles/tokens';
import type {
  MasariStudentProfile,
  StagedEnhancedPhotoResponse,
} from '@/types/onboarding';

export type PhotoFlowStage =
  | 'intro'
  | 'permission_denied'
  | 'review'
  | 'ai_consent'
  | 'enhancing'
  | 'enhanced_approval';

export interface ProfilePhotoCaptureFlowProps {
  readonly isOnboardingStep: boolean;
  readonly existingProfilePhotoUrl?: string | null;
  readonly startWithEnhanceExisting?: boolean;
  readonly autoOpenCamera?: boolean;
  readonly onPhotoCompleted: (updatedProfile: MasariStudentProfile) => void;
  readonly onSkipOrClose: (updatedProfile?: MasariStudentProfile) => void;
}

export function ProfilePhotoCaptureFlow({
  isOnboardingStep,
  existingProfilePhotoUrl = null,
  startWithEnhanceExisting = false,
  autoOpenCamera = false,
  onPhotoCompleted,
  onSkipOrClose,
}: ProfilePhotoCaptureFlowProps): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const rowDir = locale.rowDirection;

  const [stage, setStage] = useState<PhotoFlowStage>(
    startWithEnhanceExisting ? 'ai_consent' : 'intro',
  );
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [captured, setCaptured] = useState<CapturedCameraAsset | null>(null);
  const [storeOriginalBackup, setStoreOriginalBackup] = useState(false);
  const [stagedEnhancement, setStagedEnhancement] =
    useState<StagedEnhancedPhotoResponse | null>(null);
  const [discardedStagedIds, setDiscardedStagedIds] = useState<string[]>([]);
  const [compareTab, setCompareTab] = useState<'enhanced' | 'original'>(
    'enhanced',
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [classifiedError, setClassifiedError] =
    useState<ClassifiedPhotoError | null>(null);

  const actionLockRef = useRef(false);

  const handleOpenCustomCamera = useCallback(async () => {
    if (actionLockRef.current || isSubmitting) {
      return;
    }
    setClassifiedError(null);
    try {
      const existing = await Camera.getCameraPermissionsAsync();
      let granted = existing.granted;
      if (!granted) {
        const requested = await Camera.requestCameraPermissionsAsync();
        granted = requested.granted;
      }
      if (!granted) {
        setStage('permission_denied');
        return;
      }
      setCameraModalOpen(true);
    } catch {
      setClassifiedError({
        code: 'upload_failed',
        messageKey: 'photo.cameraUnavailableBody',
        fallbackMessage: t('photo.cameraUnavailableBody'),
        canRetry: true,
        canUseOriginal: false,
      });
    }
  }, [isSubmitting, t]);

  const autoLaunchedRef = useRef(false);
  useEffect(() => {
    if (Platform.OS !== 'web' && autoOpenCamera && !startWithEnhanceExisting && !autoLaunchedRef.current) {
      autoLaunchedRef.current = true;
      void handleOpenCustomCamera();
    }
  }, [autoOpenCamera, handleOpenCustomCamera, startWithEnhanceExisting]);

  const handleCameraCaptured = useCallback(
    (asset: CapturedCameraAsset) => {
      setCameraModalOpen(false);
      setClassifiedError(null);
      if (stagedEnhancement?.staged_object_id) {
        setDiscardedStagedIds((prev) => [
          ...prev,
          stagedEnhancement.staged_object_id,
        ]);
      }
      setStagedEnhancement(null);
      setCaptured(asset);
      setStage('review');
    },
    [stagedEnhancement],
  );

  const handleChoosePhoto = useCallback(async () => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setIsSubmitting(true);
    setClassifiedError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.9,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const context = ImageManipulator.manipulate(asset.uri);
      if (asset.width > 1600 || asset.height > 1600) {
        context.resize(asset.width >= asset.height ? { width: 1600 } : { height: 1600 });
      }
      const image = await context.renderAsync();
      const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
      handleCameraCaptured({ uri: saved.uri, name: 'profile-photo.jpg', mimeType: 'image/jpeg', width: saved.width, height: saved.height });
    } catch (error) {
      setClassifiedError(classifyPhotoWorkflowError(error, 'upload'));
    } finally {
      actionLockRef.current = false;
      setIsSubmitting(false);
    }
  }, [handleCameraCaptured]);

  const retakePhoto = Platform.OS === 'web' ? handleChoosePhoto : handleOpenCustomCamera;
  const retakeLabel = Platform.OS === 'web' ? t('profileEditor.choosePhoto') : t('photo.retakePhotoButton');

  const handleSkipOrCancel = useCallback(async () => {
    if (actionLockRef.current || isSubmitting) {
      return;
    }
    if (!isOnboardingStep) {
      onSkipOrClose();
      return;
    }
    actionLockRef.current = true;
    setIsSubmitting(true);
    setClassifiedError(null);
    try {
      const res = await onboardingApi.skipProfilePhoto();
      onSkipOrClose(res.profile);
    } catch (error) {
      setClassifiedError(classifyPhotoWorkflowError(error, 'general'));
    } finally {
      actionLockRef.current = false;
      setIsSubmitting(false);
    }
  }, [isOnboardingStep, isSubmitting, onSkipOrClose]);

  const handleUseOriginalPhoto = useCallback(async () => {
    if (actionLockRef.current || isSubmitting || !captured) {
      return;
    }
    actionLockRef.current = true;
    setIsSubmitting(true);
    setClassifiedError(null);
    try {
      const res = await onboardingApi.approveOriginalPhoto({
        uri: captured.uri,
        name: captured.name,
        mimeType: captured.mimeType,
        discardStagedObjectId: stagedEnhancement?.staged_object_id ?? null,
      });
      onPhotoCompleted(res.profile);
    } catch (error) {
      setClassifiedError(classifyPhotoWorkflowError(error, 'upload'));
    } finally {
      actionLockRef.current = false;
      setIsSubmitting(false);
    }
  }, [captured, isSubmitting, onPhotoCompleted, stagedEnhancement]);

  const handleConfirmAiEnhancement = useCallback(async () => {
    if (actionLockRef.current || isSubmitting) {
      return;
    }
    if (!captured && !startWithEnhanceExisting) {
      return;
    }
    const previousStagedId = stagedEnhancement?.staged_object_id ?? null;
    actionLockRef.current = true;
    setClassifiedError(null);
    setStage('enhancing');
    setIsSubmitting(true);
    try {
      const staged = captured
        ? await onboardingApi.stageAiEnhancedPhoto({
            uri: captured.uri,
            name: captured.name,
            mimeType: captured.mimeType,
            aiEnhancementConsent: true,
          })
        : await onboardingApi.stageAiEnhancedFromCurrentPhoto({
            aiEnhancementConsent: true,
          });
      if (previousStagedId) {
        setDiscardedStagedIds((prev) => [...prev, previousStagedId]);
      }
      setStagedEnhancement(staged);
      setCompareTab('enhanced');
      setStage('enhanced_approval');
    } catch (error) {
      setClassifiedError(classifyPhotoWorkflowError(error, 'enhance'));
      setStage(captured ? 'ai_consent' : 'ai_consent');
    } finally {
      actionLockRef.current = false;
      setIsSubmitting(false);
    }
  }, [captured, isSubmitting, stagedEnhancement, startWithEnhanceExisting]);

  const handleApproveEnhanced = useCallback(async () => {
    if (actionLockRef.current || isSubmitting || !stagedEnhancement) {
      return;
    }
    actionLockRef.current = true;
    setIsSubmitting(true);
    setClassifiedError(null);
    try {
      const res = await onboardingApi.approveEnhancedPhoto({
        stagedObjectId: stagedEnhancement.staged_object_id,
        originalCapture: storeOriginalBackup ? captured : null,
        storeOriginalConsented: storeOriginalBackup,
        discardPreviousStagedIds: discardedStagedIds,
      });
      onPhotoCompleted(res.profile);
    } catch (error) {
      setClassifiedError(classifyPhotoWorkflowError(error, 'upload'));
    } finally {
      actionLockRef.current = false;
      setIsSubmitting(false);
    }
  }, [
    captured,
    discardedStagedIds,
    isSubmitting,
    onPhotoCompleted,
    stagedEnhancement,
    storeOriginalBackup,
  ]);

  const originalPreviewUri = captured?.uri ?? existingProfilePhotoUrl ?? null;
  const activeComparisonUri =
    compareTab === 'original' && originalPreviewUri
      ? originalPreviewUri
      : (stagedEnhancement?.preview_url ?? originalPreviewUri);

  return (
    <View style={styles.container}>
      {classifiedError ? (
        <View
          accessibilityRole="alert"
          style={[styles.errorBanner, { flexDirection: rowDir }]}>
          <Ionicons
            name="alert-circle-outline"
            size={18}
            color={masariColors.error}
          />
          <AppText
            variant="bodySmall"
            style={[styles.errorText, { textAlign: locale.textAlignStart }]}>
            {t(classifiedError.messageKey, {
              defaultValue: classifiedError.fallbackMessage,
            })}
          </AppText>
        </View>
      ) : null}

      {/* STAGE 1: MINIMAL PHOTO INTRODUCTION */}
      {stage === 'intro' ? (
        <View style={styles.introSurface}>
          <View style={styles.illustrationCluster}>
            <View style={styles.lavenderHalo} />
            <View style={styles.pinkDot} />
            <View style={styles.portraitBadge}>
              {existingProfilePhotoUrl ? (
                <Image
                  source={{ uri: existingProfilePhotoUrl }}
                  style={styles.fillImage}
                />
              ) : (
                <Ionicons
                  name="camera-outline"
                  size={30}
                  color={masariColors.primary}
                />
              )}
            </View>
          </View>

          <View style={styles.copyCluster}>
            <AppText
              variant="title"
              weight="700"
              accessibilityRole="header"
              style={styles.centerHeading}>
              {t('photo.introTitle')}
            </AppText>
            <AppText variant="bodySmall" style={styles.centerSubtext}>
              {t('photo.introSubtitle')}
            </AppText>
          </View>

          <View style={styles.introFeatureBox}>
            <View style={[styles.introFeatureRow, { flexDirection: rowDir }]}>
              <Ionicons
                name="sparkles-outline"
                size={16}
                color={masariColors.violet}
              />
              <AppText
                variant="caption"
                style={[
                  styles.introFeatureText,
                  { textAlign: locale.textAlignStart },
                ]}>
                {t('photo.consentBullet2')}
              </AppText>
            </View>
            <View style={[styles.introFeatureRow, { flexDirection: rowDir }]}>
              <Ionicons
                name="shield-checkmark-outline"
                size={16}
                color={masariColors.primary}
              />
              <AppText
                variant="caption"
                style={[
                  styles.introFeatureText,
                  { textAlign: locale.textAlignStart },
                ]}>
                {t('photo.consentBullet3')}
              </AppText>
            </View>
          </View>

          <View style={styles.buttonStack}>
            <PrimaryButton
              label={t('profileEditor.choosePhoto')}
              icon="images-outline"
              loading={isSubmitting}
              onPress={() => { void handleChoosePhoto(); }}
            />
            <SecondaryButton
              label={t('photo.takePhotoButton')}
              icon="camera-outline"
              disabled={isSubmitting}
              onPress={() => {
                void handleOpenCustomCamera();
              }}
            />
            <SecondaryButton
              label={
                isOnboardingStep
                  ? t('photo.skipForNowButton')
                  : t('photo.cancelButton')
              }
              loading={isSubmitting}
              onPress={() => {
                void handleSkipOrCancel();
              }}
            />
          </View>
        </View>
      ) : stage === 'permission_denied' ? (
        /* CAMERA PERMISSION GUIDANCE */
        <View style={styles.introSurface}>
          <View style={styles.permissionIconBox}>
            <Ionicons
              name="lock-closed-outline"
              size={26}
              color={masariColors.warning}
            />
          </View>
          <View style={styles.copyCluster}>
            <AppText
              variant="title"
              weight="700"
              accessibilityRole="header"
              style={styles.centerHeading}>
              {t('photo.permissionDeniedTitle')}
            </AppText>
            <AppText variant="bodySmall" style={styles.centerSubtext}>
              {t('photo.permissionDeniedBody')}
            </AppText>
          </View>

          <View style={styles.buttonStack}>
            <PrimaryButton
              label={t('onboarding.openDeviceSettings')}
              icon="settings-outline"
              onPress={() => {
                void Linking.openSettings();
              }}
            />
            <SecondaryButton
              label={t('onboarding.retryCall')}
              onPress={() => {
                void handleOpenCustomCamera();
              }}
            />
            <TouchTarget
              accessibilityRole="button"
              accessibilityLabel={
                isOnboardingStep
                  ? t('photo.skipForNowButton')
                  : t('photo.cancelButton')
              }
              onPress={() => {
                void handleSkipOrCancel();
              }}
              style={styles.ghostAction}>
              <AppText
                variant="bodySmall"
                weight="600"
                style={styles.ghostActionText}>
                {isOnboardingStep
                  ? t('photo.skipForNowButton')
                  : t('photo.cancelButton')}
              </AppText>
            </TouchTarget>
          </View>
        </View>
      ) : stage === 'review' ? (
        /* STAGE 3: CLEAN PHOTO REVIEW SCREEN */
        <View style={styles.stageWrap}>
          <View style={styles.stageHeaderCopy}>
            <AppText
              variant="title"
              weight="700"
              accessibilityRole="header"
              style={styles.centerHeading}>
              {t('photo.previewTitle')}
            </AppText>
            <AppText variant="caption" style={styles.centerSubtext}>
              {t('photo.previewSubtitle')}
            </AppText>
          </View>

          {originalPreviewUri ? (
            <View style={styles.portraitPreviewFrame}>
              <Image
                source={{ uri: originalPreviewUri }}
                accessibilityLabel={t('photo.originalPhotoBadge')}
                style={styles.fillImage}
              />
            </View>
          ) : null}

          <View style={styles.buttonStack}>
            <PrimaryButton
              label={t('photo.useThisPhotoButton')}
              icon="checkmark-circle-outline"
              loading={isSubmitting}
              onPress={() => {
                void handleUseOriginalPhoto();
              }}
            />
            <SecondaryButton
              label={t('photo.enhanceWithAiButton')}
              icon="sparkles-outline"
              disabled={isSubmitting}
              onPress={() => {
                setClassifiedError(null);
                setStage('ai_consent');
              }}
              style={styles.lavenderSecondaryBtn}
            />
            <TouchTarget
              accessibilityRole="button"
              accessibilityLabel={Platform.OS === 'web' ? retakeLabel : t('photo.retakeShortButton')}
              disabled={isSubmitting}
              onPress={() => {
                void retakePhoto();
              }}
              style={styles.ghostAction}>
              <AppText
                variant="bodySmall"
                weight="600"
                style={styles.ghostActionText}>
                {Platform.OS === 'web' ? retakeLabel : t('photo.retakeShortButton')}
              </AppText>
            </TouchTarget>
          </View>
        </View>
      ) : stage === 'ai_consent' ? (
        /* STAGE 4: COMPACT EXPLICIT AI PORTRAIT ENHANCEMENT CONSENT */
        <View style={styles.stageWrap}>
          {originalPreviewUri ? (
            <View style={styles.compactPortraitFrame}>
              <Image
                source={{ uri: originalPreviewUri }}
                accessibilityLabel={t('photo.originalPhotoBadge')}
                style={styles.fillImage}
              />
            </View>
          ) : null}

          <View style={styles.consentCard}>
            <View style={[styles.consentTitleRow, { flexDirection: rowDir }]}>
              <View style={styles.aiIconBadge}>
                <Ionicons
                  name="sparkles"
                  size={15}
                  color={masariColors.violet}
                />
              </View>
              <AppText
                variant="subtitle"
                weight="700"
                style={[styles.consentHeading, { textAlign: locale.textAlignStart }]}>
                {t('photo.consentCardTitle')}
              </AppText>
            </View>

            <AppText
              variant="bodySmall"
              style={[styles.consentBody, { textAlign: locale.textAlignStart }]}>
              {t('photo.consentSummary')}
            </AppText>

            <AppText
              variant="caption"
              style={[styles.consentNote, { textAlign: locale.textAlignStart }]}>
              {t('photo.consentLimitation')}
            </AppText>

            {captured ? (
              <View style={[styles.backupRow, { flexDirection: rowDir }]}>
                <AppText
                  variant="caption"
                  weight="500"
                  style={[styles.backupLabel, { textAlign: locale.textAlignStart }]}>
                  {t('photo.keepOriginalBackupToggle')}
                </AppText>
                <Switch
                  value={storeOriginalBackup}
                  onValueChange={setStoreOriginalBackup}
                  trackColor={{
                    false: masariColors.borderStrong,
                    true: masariColors.softSage,
                  }}
                  thumbColor={
                    storeOriginalBackup
                      ? masariColors.primary
                      : masariColors.white
                  }
                />
              </View>
            ) : null}
          </View>

          <View style={styles.buttonStack}>
            <PrimaryButton
              label={t('photo.yesEnhanceButton')}
              icon="sparkles-outline"
              loading={isSubmitting}
              onPress={() => {
                void handleConfirmAiEnhancement();
              }}
            />
            {captured ? (
              <SecondaryButton
                label={t('photo.useOriginalButton')}
                disabled={isSubmitting}
                onPress={() => {
                  void handleUseOriginalPhoto();
                }}
              />
            ) : null}
            <TouchTarget
              accessibilityRole="button"
              accessibilityLabel={
                captured ? retakeLabel : t('photo.cancelButton')
              }
              disabled={isSubmitting}
              onPress={() => {
                if (captured) {
                  void retakePhoto();
                } else {
                  onSkipOrClose();
                }
              }}
              style={styles.ghostAction}>
              <AppText
                variant="bodySmall"
                weight="600"
                style={styles.ghostActionText}>
                {captured ? retakeLabel : t('photo.cancelButton')}
              </AppText>
            </TouchTarget>
          </View>
        </View>
      ) : stage === 'enhancing' ? (
        /* STAGE 5: PROFESSIONAL AI PROCESSING STATE (NO FAKE %) */
        <View style={styles.introSurface}>
          <View style={styles.processingPortraitWrap}>
            {originalPreviewUri ? (
              <Image
                source={{ uri: originalPreviewUri }}
                style={[styles.fillImage, styles.processingDimmedImg]}
              />
            ) : null}
            <View style={styles.processingSpinnerOverlay}>
              <ActivityIndicator size="large" color={masariColors.primary} />
            </View>
          </View>

          <View style={styles.copyCluster}>
            <AppText variant="title" weight="700" style={styles.centerHeading}>
              {t('photo.enhancingTitle')}
            </AppText>
            <AppText variant="bodySmall" style={styles.centerSubtext}>
              {t('photo.enhancingSubtitle')}
            </AppText>
          </View>
        </View>
      ) : (
        /* STAGE 6: ENHANCED PHOTO APPROVAL WITH ORIGINAL VS ENHANCED COMPARISON */
        <View style={styles.stageWrap}>
          <View style={styles.stageHeaderCopy}>
            <AppText
              variant="title"
              weight="700"
              accessibilityRole="header"
              style={styles.centerHeading}>
              {t('photo.approvalTitle')}
            </AppText>
            <AppText variant="caption" style={styles.centerSubtext}>
              {t('photo.approvalSubtitle')}
            </AppText>
          </View>

          {originalPreviewUri && stagedEnhancement?.preview_url ? (
            <View style={[styles.compareTabs, { flexDirection: rowDir }]}>
              <TouchTarget
                accessibilityRole="tab"
                accessibilityState={{ selected: compareTab === 'enhanced' }}
                accessibilityLabel={t('photo.compareEnhancedTab')}
                onPress={() => setCompareTab('enhanced')}
                style={[
                  styles.compareTabBtn,
                  compareTab === 'enhanced' ? styles.compareTabSelected : null,
                ]}>
                <AppText
                  variant="caption"
                  weight="700"
                  style={
                    compareTab === 'enhanced'
                      ? styles.compareTabTextSelected
                      : styles.compareTabText
                  }>
                  {t('photo.compareEnhancedTab')}
                </AppText>
              </TouchTarget>

              <TouchTarget
                accessibilityRole="tab"
                accessibilityState={{ selected: compareTab === 'original' }}
                accessibilityLabel={t('photo.compareOriginalTab')}
                onPress={() => setCompareTab('original')}
                style={[
                  styles.compareTabBtn,
                  compareTab === 'original' ? styles.compareTabSelected : null,
                ]}>
                <AppText
                  variant="caption"
                  weight="700"
                  style={
                    compareTab === 'original'
                      ? styles.compareTabTextSelected
                      : styles.compareTabText
                  }>
                  {t('photo.compareOriginalTab')}
                </AppText>
              </TouchTarget>
            </View>
          ) : null}

          {activeComparisonUri ? (
            <View style={styles.portraitPreviewFrame}>
              <Image
                source={{ uri: activeComparisonUri }}
                accessibilityLabel={
                  compareTab === 'enhanced'
                    ? t('photo.aiEnhancedBadge')
                    : t('photo.originalPhotoBadge')
                }
                style={styles.fillImage}
              />
              <View
                style={[
                  styles.modePill,
                  compareTab === 'enhanced'
                    ? styles.modePillAi
                    : styles.modePillOriginal,
                ]}>
                {compareTab === 'enhanced' ? (
                  <Ionicons
                    name="sparkles"
                    size={11}
                    color={masariColors.violet}
                  />
                ) : null}
                <AppText
                  variant="caption"
                  weight="700"
                  style={
                    compareTab === 'enhanced'
                      ? styles.modePillAiText
                      : styles.modePillOrigText
                  }>
                  {compareTab === 'enhanced'
                    ? t('photo.aiEnhancedBadge')
                    : t('photo.originalPhotoBadge')}
                </AppText>
              </View>
            </View>
          ) : null}

          <View style={styles.buttonStack}>
            <PrimaryButton
              label={t(compareTab === 'enhanced' ? 'photo.approveEnhancedButton' : 'photo.useOriginalButton')}
              icon="checkmark-circle-outline"
              loading={isSubmitting}
              onPress={() => {
                if (compareTab === 'enhanced') void handleApproveEnhanced();
                else if (captured) void handleUseOriginalPhoto();
                else onSkipOrClose();
              }}
            />
            {compareTab === 'enhanced' ? (
              <SecondaryButton
                label={t('photo.useOriginalButton')}
                disabled={isSubmitting}
                onPress={() => {
                  if (captured) void handleUseOriginalPhoto();
                  else onSkipOrClose();
                }}
              />
            ) : null}
            <TouchTarget
              accessibilityRole="button"
              accessibilityLabel={retakeLabel}
              disabled={isSubmitting}
              onPress={() => {
                void retakePhoto();
              }}
              style={styles.ghostAction}>
              <AppText
                variant="bodySmall"
                weight="600"
                style={styles.ghostActionText}>
                {retakeLabel}
              </AppText>
            </TouchTarget>
          </View>
        </View>
      )}

      {/* CUSTOM IN-APP MASARI CAMERA MODAL */}
      <Modal
        visible={cameraModalOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setCameraModalOpen(false)}>
        {cameraModalOpen ? (
          <MasariCustomCamera
            onCapture={handleCameraCaptured}
            onClose={() => setCameraModalOpen(false)}
          />
        ) : null}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 16,
  },
  errorBanner: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: masariRadii.md,
    backgroundColor: masariColors.errorBg,
    borderWidth: 1,
    borderColor: masariColors.errorBorder,
  },
  errorText: {
    flex: 1,
    color: masariColors.error,
    lineHeight: 20,
  },
  introSurface: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.xl,
    borderWidth: 1,
    borderColor: masariColors.border,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 18,
  },
  introFeatureBox: {
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: masariRadii.md,
    backgroundColor: masariColors.background,
    borderWidth: 1,
    borderColor: masariColors.border,
    gap: 8,
  },
  introFeatureRow: {
    alignItems: 'center',
    gap: 10,
  },
  introFeatureText: {
    flex: 1,
    color: masariColors.textSecondary,
    lineHeight: 18,
  },
  stageWrap: {
    alignItems: 'center',
    gap: 18,
  },
  stageHeaderCopy: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
  },
  illustrationCluster: {
    width: 112,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lavenderHalo: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: masariColors.softLavender,
  },
  pinkDot: {
    position: 'absolute',
    top: 8,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: masariColors.blushPink,
  },
  portraitBadge: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: masariColors.surface,
    borderWidth: 2,
    borderColor: masariColors.softSage,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  permissionIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: masariColors.warningBg,
    borderWidth: 1,
    borderColor: masariColors.warningBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyCluster: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
  },
  centerHeading: {
    color: masariColors.textPrimary,
    textAlign: 'center',
    fontSize: 22,
    lineHeight: 28,
  },
  centerSubtext: {
    color: masariColors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 320,
  },
  portraitPreviewFrame: {
    width: 236,
    height: 236,
    borderRadius: 118,
    borderWidth: 3,
    borderColor: masariColors.softLavender,
    backgroundColor: masariColors.surfaceSubtle,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactPortraitFrame: {
    width: 128,
    height: 128,
    borderRadius: 64,
    borderWidth: 2.5,
    borderColor: masariColors.softLavender,
    backgroundColor: masariColors.surfaceSubtle,
    overflow: 'hidden',
  },
  processingPortraitWrap: {
    width: 152,
    height: 152,
    borderRadius: 76,
    borderWidth: 2.5,
    borderColor: masariColors.softLavender,
    backgroundColor: masariColors.softSage,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  processingDimmedImg: {
    opacity: 0.42,
  },
  processingSpinnerOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fillImage: {
    width: '100%',
    height: '100%',
  },
  consentCard: {
    width: '100%',
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.softLavender,
    padding: 16,
    gap: 10,
  },
  consentTitleRow: {
    alignItems: 'center',
    gap: 8,
  },
  aiIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: masariColors.softLavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consentHeading: {
    flex: 1,
    color: masariColors.textPrimary,
    fontSize: 16,
  },
  consentBody: {
    color: masariColors.textSecondary,
    lineHeight: 20,
  },
  consentNote: {
    color: masariColors.violet,
    lineHeight: 18,
  },
  backupRow: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: masariColors.border,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  backupLabel: {
    flex: 1,
    color: masariColors.textPrimary,
    lineHeight: 18,
  },
  compareTabs: {
    width: '100%',
    maxWidth: 280,
    padding: 4,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.surfaceSubtle,
    borderWidth: 1,
    borderColor: masariColors.border,
    gap: 4,
  },
  compareTabBtn: {
    flex: 1,
    minHeight: 36,
    borderRadius: masariRadii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compareTabSelected: {
    backgroundColor: masariColors.surface,
    borderWidth: 1,
    borderColor: masariColors.softLavender,
  },
  compareTabText: {
    color: masariColors.textSecondary,
  },
  compareTabTextSelected: {
    color: masariColors.primary,
  },
  modePill: {
    position: 'absolute',
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: masariRadii.pill,
  },
  modePillAi: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: masariColors.softLavender,
  },
  modePillOriginal: {
    backgroundColor: 'rgba(24, 37, 29, 0.78)',
  },
  modePillAiText: {
    color: masariColors.violet,
    fontSize: 11,
  },
  modePillOrigText: {
    color: masariColors.white,
    fontSize: 11,
  },
  lavenderSecondaryBtn: {
    borderColor: masariColors.violet,
    backgroundColor: masariColors.softLavender,
  },
  buttonStack: {
    width: '100%',
    gap: 10,
  },
  ghostAction: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostActionText: {
    color: masariColors.textSecondary,
  },
});
