import { Ionicons } from '@expo/vector-icons';
import {
  CameraView,
  type CameraType,
  type FlashMode,
} from 'expo-camera';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  AppState,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, IconButton, SecondaryButton, TouchTarget } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import { masariRadii } from '@/styles/tokens';

export interface CapturedCameraAsset {
  readonly uri: string;
  readonly name: string;
  readonly mimeType: 'image/jpeg';
  readonly width?: number;
  readonly height?: number;
}

export interface MasariCustomCameraProps {
  readonly onCapture: (asset: CapturedCameraAsset) => void;
  readonly onClose: () => void;
}

export function MasariCustomCamera({
  onCapture,
  onClose,
}: MasariCustomCameraProps): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const theme = useAppTheme();
  const rowDir = locale.rowDirection;

  const cameraRef = useRef<CameraView | null>(null);
  const captureLockRef = useRef(false);

  const [facing, setFacing] = useState<CameraType>('front');
  const [flash, setFlash] = useState<FlashMode>('off');
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [mountError, setMountError] = useState<string | null>(null);
  const [isAppActive, setIsAppActive] = useState(
    AppState.currentState === 'active',
  );

  // Release hardware camera cleanly whenever app enters background and re-mount on foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      setIsAppActive(nextState === 'active');
      if (nextState !== 'active') {
        setIsCameraReady(false);
      }
    });
    return () => {
      sub.remove();
    };
  }, []);

  const handleToggleFacing = useCallback(() => {
    if (isCapturing) return;
    setIsCameraReady(false);
    setFacing((prev) => {
      const next: CameraType = prev === 'front' ? 'back' : 'front';
      setFlash('off');
      return next;
    });
  }, [isCapturing]);

  const handleCycleFlash = useCallback(() => {
    if (isCapturing) return;
    setFlash((prev) => {
      if (facing === 'front') {
        return prev === 'off' ? 'screen' : 'off';
      }
      if (prev === 'off') return 'auto';
      if (prev === 'auto') return 'on';
      return 'off';
    });
  }, [facing, isCapturing]);

  const handleTakePhoto = useCallback(async () => {
    if (
      captureLockRef.current ||
      isCapturing ||
      !isCameraReady ||
      !cameraRef.current
    ) {
      return;
    }
    captureLockRef.current = true;
    setIsCapturing(true);
    setMountError(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.92,
        exif: false,
        skipProcessing: false,
      });
      if (!photo?.uri) {
        setMountError(t('photo.cameraUnavailableBody'));
        return;
      }

      let finalUri = photo.uri;
      let finalWidth = photo.width;
      let finalHeight = photo.height;
      try {
        const ctx = ImageManipulator.manipulate(photo.uri);
        if (
          photo.width &&
          photo.height &&
          Math.max(photo.width, photo.height) > 960
        ) {
          if (photo.width >= photo.height) {
            ctx.resize({ width: 960 });
          } else {
            ctx.resize({ height: 960 });
          }
        }
        const rendered = await ctx.renderAsync();
        const saved = await rendered.saveAsync({
          compress: 0.88,
          format: SaveFormat.JPEG,
        });
        if (saved.uri) {
          finalUri = saved.uri;
          finalWidth = saved.width;
          finalHeight = saved.height;
        }
      } catch {
        // Backend Pillow exif_transpose will still normalize orientation if native manipulator is unavailable.
      }

      onCapture({
        uri: finalUri,
        name: `masari-portrait-${Date.now()}.jpg`,
        mimeType: 'image/jpeg',
        width: finalWidth,
        height: finalHeight,
      });
    } catch {
      setMountError(t('photo.cameraUnavailableBody'));
    } finally {
      captureLockRef.current = false;
      setIsCapturing(false);
    }
  }, [isCameraReady, isCapturing, onCapture, t]);

  const flashIcon: keyof typeof Ionicons.glyphMap =
    flash === 'off' ? 'flash-off-outline' : 'flash';

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={[styles.safeRoot, { backgroundColor: theme.colors.background }]}>
      {/* Top Camera Bar */}
      <View style={[styles.topBar, { flexDirection: rowDir }]}>
        <IconButton
          icon="close"
          variant="surface"
          accessibilityLabel={t('photo.cameraClose')}
          onPress={onClose}
        />

        <AppText
          variant="body"
          weight="600"
          style={{ color: theme.colors.textPrimary }}>
          {t('photo.cameraTitle')}
        </AppText>

        <IconButton
          icon={flashIcon}
          variant="surface"
          accessibilityLabel={t('photo.cameraFlash')}
          iconColor={
            flash === 'off' ? theme.colors.textPrimary : theme.colors.accent
          }
          onPress={handleCycleFlash}
        />
      </View>

      {/* Rounded Live Viewfinder */}
      <View
        style={[
          styles.viewfinderWrap,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}>
        {mountError ? (
          <View style={styles.errorStateBox}>
            <Ionicons
              name="camera-outline"
              size={34}
              color={theme.colors.accent}
            />
            <AppText variant="bodySmall" style={styles.errorStateText}>
              {mountError}
            </AppText>
            <SecondaryButton
              label={t('onboarding.retryCall')}
              onPress={() => {
                setMountError(null);
                setIsCameraReady(false);
              }}
              compact
            />
          </View>
        ) : isAppActive ? (
          <>
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing={facing}
              flash={flash}
              mode="picture"
              mirror={false}
              onCameraReady={() => setIsCameraReady(true)}
              onMountError={() => {
                setMountError(t('photo.cameraUnavailableBody'));
              }}
            />

            {/* Subtle Portrait Framing Guide Overlay */}
            <View pointerEvents="none" style={styles.overlayContainer}>
              <View style={styles.guideOval}>
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />
              </View>

              <View style={styles.hintPill}>
                <AppText variant="caption" weight="600" style={styles.hintText}>
                  {t('photo.cameraGuideHint')}
                </AppText>
              </View>
            </View>

            {!isCameraReady ? (
              <View style={styles.loadingOverlay}>
                <ActivityIndicator size="small" color={theme.colors.accent} />
              </View>
            ) : null}
          </>
        ) : (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="small" color={theme.colors.accent} />
          </View>
        )}
      </View>

      {/* Bottom Camera Controls — Shutter Visually Centered in Both LTR & RTL */}
      <View style={styles.bottomDock}>
        <View style={styles.sideSlot}>
          <IconButton
            icon="camera-reverse-outline"
            variant="surface"
            size={22}
            accessibilityLabel={t('photo.cameraFlip')}
            disabled={isCapturing}
            onPress={handleToggleFacing}
            style={styles.controlCircle}
          />
        </View>

        <TouchTarget
          accessibilityRole="button"
          accessibilityLabel={t('photo.cameraCapture')}
          accessibilityState={{
            disabled: !isCameraReady || isCapturing || Boolean(mountError),
            busy: isCapturing,
          }}
          disabled={!isCameraReady || isCapturing || Boolean(mountError)}
          onPress={() => {
            void handleTakePhoto();
          }}
          style={[
            styles.shutterOuter,
            !isCameraReady || isCapturing ? styles.shutterDisabled : null,
          ]}>
          <View style={styles.shutterInner}>
            {isCapturing ? (
              <ActivityIndicator size="small" color={theme.colors.accentForeground} />
            ) : null}
          </View>
        </TouchTarget>

        <View style={styles.sideSlot}>
          {flash !== 'off' ? (
            <View style={styles.flashIndicatorPill}>
              <AppText variant="caption" weight="600" style={styles.flashBadgeText}>
                {flash.toUpperCase()}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 14,
  },
  topBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  viewfinderWrap: {
    flex: 1,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingBottom: 24,
    gap: 18,
  },
  guideOval: {
    width: 230,
    height: 292,
    borderRadius: 115,
    borderWidth: 1.5,
    borderColor: 'rgba(240, 234, 254, 0.72)',
    backgroundColor: 'transparent',
  },
  corner: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderColor: '#FFFFFF',
  },
  cornerTL: {
    top: -10,
    left: -10,
    borderTopWidth: 2.5,
    borderLeftWidth: 2.5,
    borderTopLeftRadius: 8,
  },
  cornerTR: {
    top: -10,
    right: -10,
    borderTopWidth: 2.5,
    borderRightWidth: 2.5,
    borderTopRightRadius: 8,
  },
  cornerBL: {
    bottom: -10,
    left: -10,
    borderBottomWidth: 2.5,
    borderLeftWidth: 2.5,
    borderBottomLeftRadius: 8,
  },
  cornerBR: {
    bottom: -10,
    right: -10,
    borderBottomWidth: 2.5,
    borderRightWidth: 2.5,
    borderBottomRightRadius: 8,
  },
  hintPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: masariRadii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.98)',
  },
  hintText: {
    color: '#172B22',
    textAlign: 'center',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.76)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorStateBox: {
    padding: 24,
    alignItems: 'center',
    gap: 14,
  },
  errorStateText: {
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  bottomDock: {
    height: 92,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  sideSlot: {
    width: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  shutterOuter: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 3.5,
    borderColor: '#205C3B',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterDisabled: {
    opacity: 0.55,
  },
  shutterInner: {
    width: '100%',
    height: '100%',
    borderRadius: 32,
    backgroundColor: '#205C3B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flashIndicatorPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: masariRadii.pill,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  flashBadgeText: {
    color: '#92400E',
    fontSize: 10.5,
  },
});
