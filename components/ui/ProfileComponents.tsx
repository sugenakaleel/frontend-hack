import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { TouchTarget } from '@/components/ui/TouchTarget';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii } from '@/styles/tokens';
import type { MasariProfileStrength } from '@/types/onboarding';

export interface ProfileHeroProps {
  readonly fullName: string;
  readonly email: string;
  readonly educationSummary?: string;
  readonly fieldOfStudy?: string;
  readonly photoUrl?: string | null;
  readonly initials: string;
  readonly completionPercentage: number;
  readonly completionLabel: string;
  readonly profileStrength?: MasariProfileStrength;
  readonly strengthNote?: string;
  readonly strengthCompletedBadge?: string;
  readonly isEditing: boolean;
  readonly editLabel: string;
  readonly doneEditingLabel: string;
  readonly voiceLabel: string;
  readonly photoActionLabel: string;
  readonly onAvatarPress: () => void;
  readonly onEditToggle: () => void;
  readonly onVoicePress?: () => void;
  readonly photoControlsSlot?: React.ReactNode;
}

export function ProfileHero({
  fullName,
  email,
  educationSummary,
  fieldOfStudy,
  photoUrl,
  initials,
  completionPercentage,
  completionLabel,
  profileStrength,
  strengthNote,
  strengthCompletedBadge,
  isEditing,
  editLabel,
  doneEditingLabel,
  voiceLabel,
  photoActionLabel,
  onAvatarPress,
  onEditToggle,
  onVoicePress,
  photoControlsSlot,
}: ProfileHeroProps): React.JSX.Element {
  const locale = useAppLocale();
  const rowDir = locale.rowDirection;
  const { width, fontScale } = useWindowDimensions();
  const stackActions = width < 380 || fontScale > 1.2;
  const [showStrength, setShowStrength] = useState(false);
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
  const authoritativePct =
    profileStrength?.enrichment_percentage ?? completionPercentage;
  const clampedPct = Math.max(0, Math.min(100, Math.round(authoritativePct)));
  const completedBreakdown =
    profileStrength?.section_breakdown.filter((sec) => sec.completed) ?? [];
  const topSuggestions = (profileStrength?.suggestions ?? []).slice(0, 2);

  return (
    <View style={styles.heroCard}>
      <View style={[styles.topRow, { flexDirection: rowDir }]}>
        <TouchTarget
          accessibilityRole="button"
          accessibilityLabel={photoActionLabel}
          onPress={onAvatarPress}
          style={styles.avatarRing}>
          {photoUrl && photoUrl !== failedPhotoUrl ? (
            <Image
              onError={() => setFailedPhotoUrl(photoUrl)}
              source={{ uri: photoUrl }}
              accessibilityLabel={fullName}
              style={styles.avatarImg}
            />
          ) : (
            <AppText variant="title" weight="700" style={styles.initialsText}>
              {initials}
            </AppText>
          )}
          <View style={styles.cameraCornerBadge}>
            <Ionicons name="camera" size={12} color={masariColors.white} />
          </View>
        </TouchTarget>

        <View style={styles.identityCol}>
          <AppText
            variant="title"
            weight="700"
            numberOfLines={2}
            style={[styles.nameText, { textAlign: locale.textAlignStart }]}>
            {fullName || '—'}
          </AppText>

          <View style={[styles.emailRow, { flexDirection: rowDir }]}>
            <Ionicons
              name="checkmark-circle"
              size={14}
              color={masariColors.softSage}
            />
            <AppText variant="caption" numberOfLines={1} style={styles.emailText}>
              {email}
            </AppText>
          </View>

          {educationSummary ? (
            <AppText
              variant="bodySmall"
              numberOfLines={1}
              style={[styles.eduText, { textAlign: locale.textAlignStart }]}>
              {educationSummary}
            </AppText>
          ) : null}

          {fieldOfStudy ? (
            <AppText
              variant="caption"
              numberOfLines={1}
              style={[styles.fieldText, { textAlign: locale.textAlignStart }]}>
              {fieldOfStudy}
            </AppText>
          ) : null}
        </View>
      </View>

      {/* Authoritative Optional Profile-Strength Strip (Profile Page Only) */}
      <View style={styles.strengthBox}>
        <TouchTarget accessibilityLabel={completionLabel} accessibilityState={{ expanded: showStrength }} onPress={() => setShowStrength(!showStrength)} style={[styles.completionRow, { flexDirection: rowDir }]}>
          <View style={[styles.strengthTitleRow, { flexDirection: rowDir }]}>
            <AppText
              variant="bodySmall"
              weight="700"
              style={styles.strengthHeading}>
              {completionLabel}
            </AppText>
            {strengthCompletedBadge ? (
              <View style={styles.strengthCountPill}>
                <AppText
                  variant="caption"
                  weight="600"
                  style={styles.strengthCountText}>
                  {strengthCompletedBadge}
                </AppText>
              </View>
            ) : null}
          </View>
          <AppText variant="bodySmall" weight="700" style={styles.completionPct}>
            {clampedPct}%
          </AppText>
          <Ionicons name={showStrength ? 'chevron-up' : 'chevron-down'} size={16} color={masariColors.primary} />
        </TouchTarget>

        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              { width: `${clampedPct === 0 ? 0 : Math.max(5, clampedPct)}%` },
            ]}
          />
        </View>

        {showStrength && strengthNote ? (
          <AppText
            variant="caption"
            style={[styles.strengthNote, { textAlign: locale.textAlignStart }]}>
            {strengthNote}
          </AppText>
        ) : null}

        {showStrength && completedBreakdown.length > 0 ? (
          <View style={[styles.strengthPillsWrap, { flexDirection: rowDir }]}>
            {completedBreakdown.map((sec) => (
              <View
                key={sec.id}
                style={[styles.completedSecChip, { flexDirection: rowDir }]}>
                <Ionicons
                  name="checkmark-circle"
                  size={12}
                  color={masariColors.primary}
                />
                <AppText
                  variant="caption"
                  weight="600"
                  style={styles.completedSecText}>
                  {locale.language === 'ar' ? sec.label_ar : sec.label_en}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}

        {showStrength && !isEditing && topSuggestions.length > 0 ? (
          <View style={styles.suggestionsStack}>
            {topSuggestions.map((sug) => {
              const sugText =
                locale.language === 'ar' ? sug.label_ar : sug.label_en;
              return (
                <TouchTarget
                  key={`${sug.section}-${sug.field}`}
                  accessibilityRole="button"
                  accessibilityLabel={sugText}
                  onPress={onEditToggle}
                  style={[styles.suggestionChip, { flexDirection: rowDir }]}>
                  <Ionicons
                    name="add-circle-outline"
                    size={14}
                    color={masariColors.violet}
                  />
                  <AppText
                    variant="caption"
                    weight="600"
                    style={[
                      styles.suggestionChipText,
                      { textAlign: locale.textAlignStart },
                    ]}>
                    {sugText}
                  </AppText>
                </TouchTarget>
              );
            })}
          </View>
        ) : null}
      </View>

      {photoControlsSlot}

      {/* Short, clean primary & secondary actions */}
      <View style={[styles.actionRow, { flexDirection: stackActions ? 'column' : rowDir }]}>
        <PrimaryButton
          label={isEditing ? doneEditingLabel : editLabel}
          icon={isEditing ? 'checkmark-done-outline' : 'create-outline'}
          onPress={onEditToggle}
          compact
          style={stackActions ? undefined : styles.halfBtn}
        />
        {onVoicePress && <SecondaryButton
          label={voiceLabel}
          icon="mic-outline"
          onPress={onVoicePress}
          compact
          style={stackActions ? undefined : styles.halfBtn}
        />}
      </View>
    </View>
  );
}

export interface ProfileSectionProps {
  readonly title: string;
  readonly icon?: keyof typeof Ionicons.glyphMap;
  readonly actionLabel?: string;
  readonly onActionPress?: () => void;
  readonly children: React.ReactNode;
}

export function ProfileSection({
  title,
  icon,
  actionLabel,
  onActionPress,
  children,
}: ProfileSectionProps): React.JSX.Element {
  const locale = useAppLocale();
  const rowDir = locale.rowDirection;

  return (
    <View style={styles.sectionCard}>
      <View style={[styles.sectionHeader, { flexDirection: rowDir }]}>
        <View style={[styles.sectionTitleRow, { flexDirection: rowDir }]}>
          {icon ? (
            <View style={styles.sectionIconBox}>
              <Ionicons name={icon} size={15} color={masariColors.primary} />
            </View>
          ) : null}
          <AppText variant="subtitle" weight="700" style={styles.sectionTitle}>
            {title}
          </AppText>
        </View>

        {actionLabel && onActionPress ? (
          <TouchTarget
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            onPress={onActionPress}
            style={styles.sectionActionBtn}>
            <AppText variant="caption" weight="700" style={styles.sectionActionText}>
              {actionLabel}
            </AppText>
          </TouchTarget>
        ) : null}
      </View>

      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.xl,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 12,
    gap: 12,
  },
  topRow: {
    backgroundColor: masariColors.primaryDeep,
    borderRadius: masariRadii.lg,
    padding: 20,
    alignItems: 'center',
    gap: 14,
  },
  avatarRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: masariColors.primary,
    borderWidth: 2,
    borderColor: masariColors.softLavender,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 36,
  },
  initialsText: {
    color: masariColors.white,
    fontSize: 22,
  },
  cameraCornerBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: masariColors.primaryDeep,
    borderWidth: 2,
    borderColor: masariColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  nameText: {
    fontSize: 20,
    lineHeight: 26,
    color: masariColors.white,
  },
  emailRow: {
    alignItems: 'center',
    gap: 5,
  },
  emailText: {
    color: masariColors.softSage,
    flexShrink: 1,
  },
  eduText: {
    color: masariColors.white,
    marginTop: 2,
  },
  fieldText: {
    color: masariColors.softSage,
  },
  strengthBox: {
    backgroundColor: masariColors.background,
    borderRadius: masariRadii.md,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 12,
    gap: 8,
  },
  completionRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  strengthTitleRow: {
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  strengthHeading: {
    color: masariColors.textPrimary,
    fontSize: 13.5,
  },
  strengthCountPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.softSage,
  },
  strengthCountText: {
    color: masariColors.primary,
    fontSize: 11,
  },
  completionPct: {
    color: masariColors.primary,
    fontSize: 14,
  },
  track: {
    height: 6,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.softSage,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.primary,
  },
  strengthNote: {
    color: masariColors.textSecondary,
    lineHeight: 17,
  },
  strengthPillsWrap: {
    flexWrap: 'wrap',
    gap: 6,
  },
  completedSecChip: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.softSage,
  },
  completedSecText: {
    color: masariColors.primary,
    fontSize: 11,
  },
  suggestionsStack: {
    gap: 5,
    marginTop: 2,
  },
  suggestionChip: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: masariRadii.sm,
    backgroundColor: masariColors.softLavender,
  },
  suggestionChipText: {
    flex: 1,
    color: masariColors.violet,
    fontSize: 11.5,
  },
  actionRow: {
    gap: 10,
  },
  halfBtn: {
    flex: 1,
  },
  sectionCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 20,
    gap: 16,
  },
  sectionHeader: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitleRow: {
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  sectionIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: masariColors.softSage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    color: masariColors.textPrimary,
  },
  sectionActionBtn: {
    minHeight: 32,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  sectionActionText: {
    color: masariColors.primary,
  },
  sectionBody: {
    gap: 10,
  },
});
