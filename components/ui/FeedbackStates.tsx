import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Modal, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { useAppLocale } from '@/hooks/useAppLocale';
import {
  masariColors,
  masariLayout,
  masariRadii,
  resolveSansFontFamily,
} from '@/styles/tokens';

export interface EmptyStateProps {
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly title: string;
  readonly description: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps): React.JSX.Element {
  return (
    <View style={styles.stateCard}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name={icon} size={24} color={masariColors.primary} />
      </View>
      <AppText variant="subtitle" weight="700" style={styles.centerText}>
        {title}
      </AppText>
      <AppText variant="bodySmall" style={styles.stateDesc}>
        {description}
      </AppText>
      {actionLabel && onAction ? (
        <SecondaryButton label={actionLabel} onPress={onAction} compact />
      ) : null}
    </View>
  );
}

export interface ErrorStateProps {
  readonly title: string;
  readonly message: string;
  readonly retryLabel?: string;
  readonly onRetry?: () => void;
}

export function ErrorState({
  title,
  message,
  retryLabel,
  onRetry,
}: ErrorStateProps): React.JSX.Element {
  return (
    <View accessibilityRole="alert" style={styles.errorCard}>
      <View style={styles.errorIconCircle}>
        <Ionicons name="alert-circle-outline" size={24} color={masariColors.error} />
      </View>
      <AppText variant="subtitle" weight="700" style={styles.errorTitle}>
        {title}
      </AppText>
      <AppText variant="bodySmall" style={styles.errorDesc}>
        {message}
      </AppText>
      {retryLabel && onRetry ? (
        <SecondaryButton
          label={retryLabel}
          onPress={onRetry}
          icon="refresh"
          compact
        />
      ) : null}
    </View>
  );
}

export function LoadingSkeleton({
  rows = 2,
}: {
  readonly rows?: number;
}): React.JSX.Element {
  return (
    <View style={styles.skeletonStack}>
      {Array.from({ length: rows }).map((_, idx) => (
        <View key={idx} style={styles.skeletonCard}>
          <View style={[styles.skeletonLine, { width: '36%', height: 12 }]} />
          <View style={[styles.skeletonLine, { width: '82%', height: 16 }]} />
          <View style={[styles.skeletonLine, { width: '64%', height: 12 }]} />
        </View>
      ))}
    </View>
  );
}

export interface FormFieldProps extends TextInputProps {
  readonly label: string;
  readonly required?: boolean;
  readonly optionalTag?: string;
  readonly helperText?: string;
  readonly errorText?: string;
}

export function FormField({
  label,
  required = false,
  optionalTag,
  helperText,
  errorText,
  style,
  ...rest
}: FormFieldProps): React.JSX.Element {
  const locale = useAppLocale();

  return (
    <View style={styles.fieldWrap}>
      <View style={[styles.labelRow, { flexDirection: locale.rowDirection }]}>
        <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
          {label}
          {required ? ' *' : ''}
        </AppText>
        {!required && optionalTag ? (
          <AppText variant="caption" style={styles.optionalTag}>
            {optionalTag}
          </AppText>
        ) : null}
      </View>
      <TextInput
        placeholderTextColor={masariColors.textSecondary}
        accessibilityLabel={label}
        style={[
          styles.fieldInput,
          errorText ? styles.fieldInputError : null,
          {
            textAlign: locale.textAlignStart,
            writingDirection: locale.direction,
            fontFamily: resolveSansFontFamily('400', locale.isRTL),
          },
          style,
        ]}
        {...rest}
      />
      {errorText ? (
        <AppText variant="caption" style={styles.fieldError}>
          {errorText}
        </AppText>
      ) : helperText ? (
        <AppText variant="caption" style={styles.fieldHelper}>
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
}

export interface ConfirmationDialogProps {
  readonly visible: boolean;
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
  readonly destructive?: boolean;
  readonly busy?: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

export function ConfirmationDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps): React.JSX.Element {
  const locale = useAppLocale();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.dialogCard}>
          <AppText
            variant="subtitle"
            weight="700"
            style={[styles.dialogTitle, { textAlign: locale.textAlignStart }]}>
            {title}
          </AppText>
          <AppText
            variant="bodySmall"
            style={[styles.dialogMessage, { textAlign: locale.textAlignStart }]}>
            {message}
          </AppText>
          <View style={[styles.dialogActions, { flexDirection: locale.rowDirection }]}>
            <SecondaryButton
              label={cancelLabel}
              onPress={onCancel}
              disabled={busy}
              compact
              style={styles.dialogBtn}
            />
            <PrimaryButton
              label={confirmLabel}
              onPress={onConfirm}
              destructive={destructive}
              loading={busy}
              compact
              style={styles.dialogBtn}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  stateCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: masariColors.softSage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerText: {
    color: masariColors.textPrimary,
    textAlign: 'center',
  },
  stateDesc: {
    color: masariColors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
  },
  errorCard: {
    backgroundColor: masariColors.errorBg,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.errorBorder,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  errorIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: masariColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorTitle: {
    color: masariColors.error,
    textAlign: 'center',
  },
  errorDesc: {
    color: masariColors.textPrimary,
    textAlign: 'center',
    lineHeight: 20,
  },
  skeletonStack: {
    gap: 12,
  },
  skeletonCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 10,
  },
  skeletonLine: {
    borderRadius: 6,
    backgroundColor: '#EBF0EC',
  },
  fieldWrap: {
    gap: 6,
  },
  labelRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  fieldLabel: {
    color: masariColors.textPrimary,
  },
  optionalTag: {
    color: masariColors.textSecondary,
  },
  fieldInput: {
    minHeight: masariLayout.inputHeight,
    borderRadius: masariRadii.md,
    borderWidth: 1,
    borderColor: masariColors.borderStrong,
    backgroundColor: masariColors.background,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: masariColors.textPrimary,
  },
  fieldInputError: {
    borderColor: masariColors.error,
    backgroundColor: '#FFFDFD',
  },
  fieldError: {
    color: masariColors.error,
  },
  fieldHelper: {
    color: masariColors.textSecondary,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 37, 29, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.xl,
    padding: 20,
    gap: 12,
  },
  dialogTitle: {
    color: masariColors.textPrimary,
    fontSize: 17,
  },
  dialogMessage: {
    color: masariColors.textSecondary,
    lineHeight: 20,
  },
  dialogActions: {
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  dialogBtn: {
    flex: 1,
  },
});
