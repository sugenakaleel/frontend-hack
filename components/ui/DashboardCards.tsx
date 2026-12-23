import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { TouchTarget } from '@/components/ui/TouchTarget';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

export type BadgeTone =
  | 'primary'
  | 'violet'
  | 'success'
  | 'warning'
  | 'error'
  | 'neutral';

function resolveToneColors(tone: BadgeTone): {
  readonly bg: string;
  readonly fg: string;
  readonly border: string;
} {
  switch (tone) {
    case 'primary':
      return {
        bg: masariColors.softSage,
        fg: masariColors.primary,
        border: masariColors.border,
      };
    case 'violet':
      return {
        bg: masariColors.softLavender,
        fg: masariColors.violet,
        border: '#DDD3F7',
      };
    case 'success':
      return {
        bg: masariColors.successBg,
        fg: masariColors.success,
        border: '#C5E6CF',
      };
    case 'warning':
      return {
        bg: masariColors.warningBg,
        fg: masariColors.warning,
        border: masariColors.warningBorder,
      };
    case 'error':
      return {
        bg: masariColors.errorBg,
        fg: masariColors.error,
        border: masariColors.errorBorder,
      };
    case 'neutral':
    default:
      return {
        bg: masariColors.surfaceSubtle,
        fg: masariColors.textSecondary,
        border: masariColors.border,
      };
  }
}

export interface StatusBadgeProps {
  readonly label: string;
  readonly tone?: BadgeTone;
  readonly icon?: keyof typeof Ionicons.glyphMap;
  readonly style?: StyleProp<ViewStyle>;
}

export function StatusBadge({
  label,
  tone = 'primary',
  icon,
  style,
}: StatusBadgeProps): React.JSX.Element {
  const locale = useAppLocale();
  const palette = resolveToneColors(tone);

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          flexDirection: locale.rowDirection,
        },
        style,
      ]}>
      {icon ? <Ionicons name={icon} size={13} color={palette.fg} /> : null}
      <AppText
        variant="caption"
        weight="600"
        numberOfLines={1}
        style={[styles.badgeLabel, { color: palette.fg }]}>
        {label}
      </AppText>
    </View>
  );
}

export interface ProgressBarProps {
  readonly value: number;
  readonly height?: number;
  readonly tone?: 'primary' | 'violet' | 'success';
  readonly accessibilityLabel?: string;
}

export function ProgressBar({
  value,
  height = 8,
  tone = 'primary',
  accessibilityLabel,
}: ProgressBarProps): React.JSX.Element {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const fillColor =
    tone === 'violet'
      ? masariColors.violet
      : tone === 'success'
        ? masariColors.success
        : masariColors.primary;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
      style={[
        styles.progressTrack,
        { height, borderRadius: height / 2 },
      ]}>
      <View
        style={[
          styles.progressFill,
          {
            width: `${clamped}%`,
            backgroundColor: fillColor,
            borderRadius: height / 2,
          },
        ]}
      />
    </View>
  );
}

export interface ProgressCardProps {
  readonly eyebrow?: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly progressPercent: number;
  readonly progressLabel?: string;
  readonly badgeLabel?: string;
  readonly badgeTone?: BadgeTone;
  readonly actionLabel?: string;
  readonly actionIcon?: keyof typeof Ionicons.glyphMap;
  readonly onAction?: () => void;
  readonly tone?: 'surface' | 'sage' | 'lavender';
}

export function ProgressCard({
  eyebrow,
  title,
  subtitle,
  progressPercent,
  progressLabel,
  badgeLabel,
  badgeTone = 'primary',
  actionLabel,
  actionIcon,
  onAction,
  tone = 'surface',
}: ProgressCardProps): React.JSX.Element {
  const locale = useAppLocale();
  const bg =
    tone === 'sage'
      ? masariColors.softSage
      : tone === 'lavender'
        ? masariColors.softLavender
        : masariColors.surface;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: bg },
        tone === 'surface' ? masariShadows.card : null,
      ]}>
      {(eyebrow || badgeLabel) ? (
        <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
          {eyebrow ? (
            <AppText
              variant="caption"
              weight="700"
              style={[styles.eyebrow, { textAlign: locale.textAlignStart }]}>
              {eyebrow}
            </AppText>
          ) : (
            <View />
          )}
          {badgeLabel ? <StatusBadge label={badgeLabel} tone={badgeTone} /> : null}
        </View>
      ) : null}

      <AppText
        variant="subtitle"
        weight="700"
        style={{ textAlign: locale.textAlignStart }}>
        {title}
      </AppText>

      {subtitle ? (
        <AppText
          variant="bodySmall"
          muted
          style={{ textAlign: locale.textAlignStart }}>
          {subtitle}
        </AppText>
      ) : null}

      <View style={styles.progressWrap}>
        <ProgressBar
          value={progressPercent}
          tone={tone === 'lavender' ? 'violet' : 'primary'}
          accessibilityLabel={progressLabel ?? title}
        />
        {progressLabel ? (
          <AppText
            variant="caption"
            weight="600"
            muted
            style={{ textAlign: locale.textAlignStart }}>
            {progressLabel}
          </AppText>
        ) : null}
      </View>

      {actionLabel && onAction ? (
        <PrimaryButton
          compact
          icon={actionIcon}
          label={actionLabel}
          onPress={onAction}
        />
      ) : null}
    </View>
  );
}

export interface StatCardProps {
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly value: string;
  readonly label: string;
  readonly tone?: BadgeTone;
  readonly onPress?: () => void;
}

export function StatCard({
  icon,
  value,
  label,
  tone = 'primary',
  onPress,
}: StatCardProps): React.JSX.Element {
  const locale = useAppLocale();
  const palette = resolveToneColors(tone);

  const inner = (
    <>
      <View style={[styles.statIconWrap, { backgroundColor: palette.bg }]}>
        <Ionicons name={icon} size={18} color={palette.fg} />
      </View>
      <AppText
        variant="title"
        weight="700"
        style={{ textAlign: locale.textAlignStart }}>
        {value}
      </AppText>
      <AppText
        variant="caption"
        muted
        numberOfLines={2}
        style={{ textAlign: locale.textAlignStart }}>
        {label}
      </AppText>
    </>
  );

  if (onPress) {
    return (
      <TouchTarget
        accessibilityRole="button"
        accessibilityLabel={`${value} ${label}`}
        onPress={onPress}
        style={[styles.statCard, masariShadows.card]}>
        {inner}
      </TouchTarget>
    );
  }

  return <View style={[styles.statCard, masariShadows.card]}>{inner}</View>;
}

export interface FeatureCardProps {
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly title: string;
  readonly description: string;
  readonly badgeLabel?: string;
  readonly tone?: BadgeTone;
  readonly actionLabel?: string;
  readonly onPress: () => void;
  readonly style?: StyleProp<ViewStyle>;
}

export function FeatureCard({
  icon,
  title,
  description,
  badgeLabel,
  tone = 'primary',
  actionLabel,
  onPress,
  style,
}: FeatureCardProps): React.JSX.Element {
  const locale = useAppLocale();
  const palette = resolveToneColors(tone);

  return (
    <TouchTarget
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={[styles.featureCard, masariShadows.card, style]}>
      <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
        <View style={[styles.featureIconWrap, { backgroundColor: palette.bg }]}>
          <Ionicons name={icon} size={20} color={palette.fg} />
        </View>
        {badgeLabel ? <StatusBadge label={badgeLabel} tone={tone} /> : null}
      </View>
      <AppText
        variant="body"
        weight="700"
        numberOfLines={2}
        style={{ textAlign: locale.textAlignStart }}>
        {title}
      </AppText>
      <AppText
        variant="caption"
        muted
        numberOfLines={3}
        style={[styles.featureDesc, { textAlign: locale.textAlignStart }]}>
        {description}
      </AppText>
      {actionLabel ? (
        <View style={[styles.featureFooter, { flexDirection: locale.rowDirection }]}>
          <AppText variant="caption" weight="700" style={{ color: palette.fg }}>
            {actionLabel}
          </AppText>
          <Ionicons
            name={locale.isRTL ? 'chevron-back' : 'chevron-forward'}
            size={14}
            color={palette.fg}
          />
        </View>
      ) : null}
    </TouchTarget>
  );
}

export interface QuickActionCardProps {
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly title: string;
  readonly description: string;
  readonly tone?: BadgeTone;
  readonly onPress: () => void;
}

export function QuickActionCard({
  icon,
  title,
  description,
  tone = 'primary',
  onPress,
}: QuickActionCardProps): React.JSX.Element {
  const locale = useAppLocale();
  const palette = resolveToneColors(tone);

  return (
    <TouchTarget
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={[
        styles.quickActionCard,
        { flexDirection: locale.rowDirection },
      ]}>
      <View style={[styles.featureIconWrap, { backgroundColor: palette.bg }]}>
        <Ionicons name={icon} size={20} color={palette.fg} />
      </View>
      <View style={styles.flexOne}>
        <AppText
          variant="body"
          weight="700"
          style={{ textAlign: locale.textAlignStart }}>
          {title}
        </AppText>
        <AppText
          variant="caption"
          muted
          numberOfLines={2}
          style={{ textAlign: locale.textAlignStart }}>
          {description}
        </AppText>
      </View>
      <Ionicons
        name={locale.isRTL ? 'chevron-back' : 'chevron-forward'}
        size={18}
        color={masariColors.textSecondary}
      />
    </TouchTarget>
  );
}

export type LessonCardStatus = 'completed' | 'in_progress' | 'not_started';

export interface LessonCardProps {
  readonly lessonNumber: number;
  readonly title: string;
  readonly durationLabel?: string;
  readonly status: LessonCardStatus;
  readonly statusLabel: string;
  readonly subtitle?: string;
  readonly onPress: () => void;
}

export function LessonCard({
  lessonNumber,
  title,
  durationLabel,
  status,
  statusLabel,
  subtitle,
  onPress,
}: LessonCardProps): React.JSX.Element {
  const locale = useAppLocale();
  const tone: BadgeTone =
    status === 'completed'
      ? 'success'
      : status === 'in_progress'
        ? 'primary'
        : 'neutral';
  const badgeIcon: keyof typeof Ionicons.glyphMap =
    status === 'completed'
      ? 'checkmark-circle'
      : status === 'in_progress'
        ? 'play-circle'
        : 'ellipse-outline';

  return (
    <TouchTarget
      accessibilityRole="button"
      accessibilityLabel={`${lessonNumber}. ${title}`}
      onPress={onPress}
      style={[
        styles.lessonCard,
        masariShadows.card,
        { flexDirection: locale.rowDirection },
      ]}>
      <View
        style={[
          styles.lessonNumCircle,
          status === 'completed'
            ? styles.lessonNumDone
            : status === 'in_progress'
              ? styles.lessonNumActive
              : null,
        ]}>
        {status === 'completed' ? (
          <Ionicons name="checkmark" size={16} color={masariColors.white} />
        ) : (
          <AppText
            variant="bodySmall"
            weight="700"
            style={{
              color:
                status === 'in_progress'
                  ? masariColors.white
                  : masariColors.textPrimary,
            }}>
            {String(lessonNumber)}
          </AppText>
        )}
      </View>

      <View style={styles.flexOne}>
        <AppText
          variant="body"
          weight="600"
          style={{ textAlign: locale.textAlignStart }}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText
            variant="caption"
            muted
            numberOfLines={2}
            style={{ textAlign: locale.textAlignStart }}>
            {subtitle}
          </AppText>
        ) : null}
        <View style={[styles.lessonMetaRow, { flexDirection: locale.rowDirection }]}>
          <StatusBadge label={statusLabel} tone={tone} icon={badgeIcon} />
          {durationLabel ? (
            <View style={[styles.inlineMeta, { flexDirection: locale.rowDirection }]}>
              <Ionicons
                name="time-outline"
                size={13}
                color={masariColors.textSecondary}
              />
              <AppText variant="caption" muted>
                {durationLabel}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>

      <Ionicons
        name={locale.isRTL ? 'chevron-back' : 'chevron-forward'}
        size={18}
        color={masariColors.textSecondary}
      />
    </TouchTarget>
  );
}

export interface SkillCardProps {
  readonly name: string;
  readonly evidenceLabel: string;
  readonly statusLabel?: string;
  readonly tone?: BadgeTone;
  readonly description?: string;
  readonly icon?: keyof typeof Ionicons.glyphMap;
}

export function SkillCard({
  name,
  evidenceLabel,
  statusLabel,
  tone = 'primary',
  description,
  icon = 'ribbon-outline',
}: SkillCardProps): React.JSX.Element {
  const locale = useAppLocale();
  const palette = resolveToneColors(tone);

  return (
    <View style={[styles.skillCard, masariShadows.card]}>
      <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
        <View style={[styles.skillTitleRow, { flexDirection: locale.rowDirection }]}>
          <View style={[styles.skillIconWrap, { backgroundColor: palette.bg }]}>
            <Ionicons name={icon} size={16} color={palette.fg} />
          </View>
          <AppText
            variant="body"
            weight="700"
            style={[styles.flexOne, { textAlign: locale.textAlignStart }]}>
            {name}
          </AppText>
        </View>
        {statusLabel ? <StatusBadge label={statusLabel} tone={tone} /> : null}
      </View>
      <AppText
        variant="caption"
        muted
        style={{ textAlign: locale.textAlignStart }}>
        {evidenceLabel}
      </AppText>
      {description ? (
        <AppText
          variant="bodySmall"
          style={{ textAlign: locale.textAlignStart }}>
          {description}
        </AppText>
      ) : null}
    </View>
  );
}

export interface ResourceCardProps {
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly title: string;
  readonly formatLabel: string;
  readonly metaLabel?: string;
  readonly openLabel: string;
  readonly shareLabel?: string;
  readonly onOpen: () => void;
  readonly onShare?: () => void;
}

export function ResourceCard({
  icon,
  title,
  formatLabel,
  metaLabel,
  openLabel,
  shareLabel,
  onOpen,
  onShare,
}: ResourceCardProps): React.JSX.Element {
  const locale = useAppLocale();

  return (
    <View style={[styles.card, masariShadows.card]}>
      <View style={[styles.skillTitleRow, { flexDirection: locale.rowDirection }]}>
        <View style={[styles.featureIconWrap, { backgroundColor: masariColors.softSage }]}>
          <Ionicons name={icon} size={20} color={masariColors.primary} />
        </View>
        <View style={styles.flexOne}>
          <StatusBadge label={formatLabel} tone="violet" style={styles.selfStart} />
          <AppText
            variant="body"
            weight="700"
            style={[styles.resourceTitle, { textAlign: locale.textAlignStart }]}>
            {title}
          </AppText>
          {metaLabel ? (
            <AppText
              variant="caption"
              muted
              style={{ textAlign: locale.textAlignStart }}>
              {metaLabel}
            </AppText>
          ) : null}
        </View>
      </View>
      <View style={[styles.resourceActions, { flexDirection: locale.rowDirection }]}>
        <View style={styles.flexOne}>
          <SecondaryButton compact icon="open-outline" label={openLabel} onPress={onOpen} />
        </View>
        {onShare && shareLabel ? (
          <SecondaryButton compact icon="share-outline" label={shareLabel} onPress={onShare} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  selfStart: {
    alignSelf: 'flex-start',
  },
  rowBetween: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badge: {
    borderRadius: masariRadii.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  badgeLabel: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  progressTrack: {
    width: '100%',
    backgroundColor: masariColors.surfaceSubtle,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  card: {
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 10,
    backgroundColor: masariColors.surface,
  },
  eyebrow: {
    color: masariColors.primary,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    fontSize: 11,
  },
  progressWrap: {
    gap: 6,
  },
  statCard: {
    flex: 1,
    minWidth: 110,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    backgroundColor: masariColors.surface,
    padding: 14,
    gap: 6,
  },
  statIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureCard: {
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    backgroundColor: masariColors.surface,
    padding: 16,
    gap: 8,
  },
  featureIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  featureDesc: {
    lineHeight: 18,
  },
  featureFooter: {
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  quickActionCard: {
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    backgroundColor: masariColors.surface,
    padding: 14,
    gap: 12,
    alignItems: 'center',
  },
  lessonCard: {
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    backgroundColor: masariColors.surface,
    padding: 14,
    gap: 12,
    alignItems: 'center',
  },
  lessonNumCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: masariColors.surfaceSubtle,
    borderWidth: 1,
    borderColor: masariColors.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  lessonNumActive: {
    backgroundColor: masariColors.primary,
    borderColor: masariColors.primary,
  },
  lessonNumDone: {
    backgroundColor: masariColors.success,
    borderColor: masariColors.success,
  },
  lessonMetaRow: {
    marginTop: 6,
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  inlineMeta: {
    alignItems: 'center',
    gap: 4,
  },
  skillCard: {
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    backgroundColor: masariColors.surface,
    padding: 14,
    gap: 8,
  },
  skillTitleRow: {
    flex: 1,
    alignItems: 'center',
    gap: 10,
  },
  skillIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  resourceTitle: {
    marginTop: 4,
  },
  resourceActions: {
    gap: 8,
    alignItems: 'center',
  },
});
