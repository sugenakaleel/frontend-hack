import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { TouchTarget } from '@/components/ui/TouchTarget';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

export interface OpportunityCardProps {
  readonly title: string;
  readonly provider: string;
  readonly category: string;
  readonly location: string;
  readonly deadline?: string | null;
  readonly verifiedCompensation?: string | null;
  readonly summary?: string;
  readonly matchReason?: string;
  readonly verified?: boolean;
  readonly verifiedLabel?: string;
  readonly isSaved?: boolean;
  readonly bookmarkBusy?: boolean;
  readonly bookmarkAccessibilityLabel?: string;
  readonly onBookmarkPress?: () => void;
  readonly viewDetailsLabel?: string;
  readonly onPress: () => void;
}

function getCategoryTone(category: string): {
  readonly bg: string;
  readonly fg: string;
} {
  const norm = category.toLowerCase();
  if (norm.includes('scholar') || norm.includes('fellow')) {
    return { bg: masariColors.softLavender, fg: masariColors.violet };
  }
  if (norm.includes('intern') || norm.includes('trainee')) {
    return { bg: masariColors.softSage, fg: masariColors.primary };
  }
  if (norm.includes('grad')) {
    return { bg: masariColors.blushPink, fg: '#9D174D' };
  }
  return { bg: masariColors.surfaceSubtle, fg: masariColors.textSecondary };
}

export function OpportunityCard({
  title,
  provider,
  category,
  location,
  deadline,
  verifiedCompensation,
  summary,
  matchReason,
  verified = false,
  verifiedLabel = 'Verified',
  isSaved = false,
  bookmarkBusy = false,
  bookmarkAccessibilityLabel = 'Bookmark',
  onBookmarkPress,
  viewDetailsLabel,
  onPress,
}: OpportunityCardProps): React.JSX.Element {
  const locale = useAppLocale();
  const tone = getCategoryTone(category);

  return (
    <View style={styles.card}>
      <View style={[styles.topRow, { flexDirection: locale.rowDirection }]}>
        <View style={[styles.topBadgesWrap, { flexDirection: locale.rowDirection }]}>
          <View style={[styles.categoryPill, { backgroundColor: tone.bg }]}>
            <AppText
              variant="caption"
              weight="600"
              numberOfLines={1}
              style={{ color: tone.fg, fontSize: 11.5 }}>
              {category}
            </AppText>
          </View>

          {verified ? (
            <View
              style={[styles.verifiedChip, { flexDirection: locale.rowDirection }]}>
              <Ionicons
                name="shield-checkmark"
                size={13}
                color={masariColors.primary}
              />
              <AppText
                variant="caption"
                weight="600"
                style={styles.verifiedText}>
                {verifiedLabel}
              </AppText>
            </View>
          ) : null}
        </View>

        {onBookmarkPress ? (
          <TouchTarget
            accessibilityRole="button"
            accessibilityLabel={bookmarkAccessibilityLabel}
            accessibilityState={{ selected: isSaved, busy: bookmarkBusy }}
            disabled={bookmarkBusy}
            onPress={onBookmarkPress}
            style={[
              styles.bookmarkBtn,
              isSaved ? styles.bookmarkBtnActive : null,
            ]}>
            <Ionicons
              name={isSaved ? 'bookmark' : 'bookmark-outline'}
              size={17}
              color={isSaved ? masariColors.primary : masariColors.textSecondary}
            />
          </TouchTarget>
        ) : null}
      </View>

      <TouchTarget
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={onPress}
        style={styles.cardBodyTap}>
        <AppText
          variant="subtitle"
          weight="700"
          numberOfLines={2}
          style={[styles.title, { textAlign: locale.textAlignStart }]}>
          {title}
        </AppText>

        <View style={[styles.metaRow, { flexDirection: locale.rowDirection }]}>
          <AppText
            variant="caption"
            weight="600"
            numberOfLines={1}
            style={[styles.providerText, { textAlign: locale.textAlignStart }]}>
            {provider}
          </AppText>
          <AppText variant="caption" style={styles.dot}>
            •
          </AppText>
          <AppText variant="caption" numberOfLines={1} style={styles.metaText}>
            {location}
          </AppText>
        </View>

        {deadline || verifiedCompensation ? (
          <View
            style={[styles.metaStripRow, { flexDirection: locale.rowDirection }]}>
            {deadline ? (
              <View
                style={[styles.deadlineRow, { flexDirection: locale.rowDirection }]}>
                <Ionicons
                  name="calendar-outline"
                  size={13}
                  color={masariColors.textSecondary}
                />
                <AppText variant="caption" style={styles.metaText}>
                  {deadline}
                </AppText>
              </View>
            ) : null}

            {verifiedCompensation ? (
              <View style={styles.compBadge}>
                <AppText variant="caption" weight="600" style={styles.compText}>
                  {verifiedCompensation}
                </AppText>
              </View>
            ) : null}
          </View>
        ) : null}

        {summary ? (
          <AppText
            variant="bodySmall"
            numberOfLines={2}
            style={[styles.summary, { textAlign: locale.textAlignStart }]}>
            {summary}
          </AppText>
        ) : null}

        {matchReason ? (
          <View
            style={[styles.matchReasonBox, { flexDirection: locale.rowDirection }]}>
            <Ionicons
              name="sparkles-outline"
              size={13}
              color={masariColors.violet}
            />
            <AppText
              variant="caption"
              weight="600"
              numberOfLines={2}
              style={[
                styles.matchReasonText,
                { textAlign: locale.textAlignStart },
              ]}>
              {matchReason}
            </AppText>
          </View>
        ) : null}

        {viewDetailsLabel ? (
          <View
            style={[styles.footerActionRow, { flexDirection: locale.rowDirection }]}>
            <AppText
              variant="caption"
              weight="700"
              style={styles.viewDetailsText}>
              {viewDetailsLabel}
            </AppText>
            <Ionicons
              name={locale.isRTL ? 'arrow-back' : 'arrow-forward'}
              size={14}
              color={masariColors.primary}
            />
          </View>
        ) : null}
      </TouchTarget>
    </View>
  );
}

export interface CourseCardProps {
  readonly title: string;
  readonly category: string;
  readonly provider?: string;
  readonly level?: string;
  readonly description?: string;
  readonly reason?: string;
  readonly statusLabel: string;
  readonly actionLabel?: string;
  readonly progressPercent?: number | null;
  readonly comingSoon?: boolean;
  readonly onPress?: () => void;
}

export function CourseCard({
  title,
  category,
  provider,
  level,
  description,
  reason,
  statusLabel,
  actionLabel,
  progressPercent,
  comingSoon = false,
  onPress,
}: CourseCardProps): React.JSX.Element {
  const locale = useAppLocale();
  const content = (
    <>
      <View style={[styles.topRow, { flexDirection: locale.rowDirection }]}>
        <View
          style={[
            styles.categoryPill,
            {
              backgroundColor: comingSoon
                ? masariColors.softLavender
                : masariColors.softSage,
            },
          ]}>
          <AppText
            variant="caption"
            weight="600"
            style={{
              color: comingSoon ? masariColors.violet : masariColors.primary,
              fontSize: 11.5,
            }}>
            {category}
          </AppText>
        </View>

        <AppText
          variant="caption"
          weight="600"
          style={comingSoon ? styles.violetMeta : styles.metaText}>
          {level ? `${level} • ${statusLabel}` : statusLabel}
        </AppText>
      </View>

      <AppText
        variant="subtitle"
        weight="700"
        numberOfLines={2}
        style={[styles.title, { textAlign: locale.textAlignStart }]}>
        {title}
      </AppText>

      {provider ? (
        <AppText
          variant="caption"
          weight="600"
          numberOfLines={1}
          style={[styles.providerText, { textAlign: locale.textAlignStart }]}>
          {provider}
        </AppText>
      ) : null}

      {description ? (
        <AppText
          variant="bodySmall"
          numberOfLines={2}
          style={[styles.summary, { textAlign: locale.textAlignStart }]}>
          {description}
        </AppText>
      ) : null}

      {reason ? (
        <View
          style={[styles.matchReasonBox, { flexDirection: locale.rowDirection }]}>
          <Ionicons
            name="school-outline"
            size={13}
            color={masariColors.primary}
          />
          <AppText
            variant="caption"
            weight="600"
            numberOfLines={1}
            style={[
              styles.courseReasonText,
              { textAlign: locale.textAlignStart },
            ]}>
            {reason}
          </AppText>
        </View>
      ) : null}

      {typeof progressPercent === 'number' && !comingSoon ? (
        <View style={styles.courseProgressWrap}>
          <View style={styles.courseTrack}>
            <View
              style={[
                styles.courseFill,
                { width: `${Math.max(4, Math.min(100, progressPercent))}%` },
              ]}
            />
          </View>
          <AppText variant="caption" weight="600" style={styles.progressPct}>
            {Math.round(progressPercent)}%
          </AppText>
        </View>
      ) : null}

      {actionLabel && onPress && !comingSoon ? (
        <View
          style={[styles.footerActionRow, { flexDirection: locale.rowDirection }]}>
          <AppText
            variant="caption"
            weight="700"
            style={styles.viewDetailsText}>
            {actionLabel}
          </AppText>
          <Ionicons
            name={locale.isRTL ? 'arrow-back' : 'arrow-forward'}
            size={14}
            color={masariColors.primary}
          />
        </View>
      ) : null}
    </>
  );

  if (onPress) {
    return (
      <TouchTarget
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={onPress}
        style={styles.card}>
        {content}
      </TouchTarget>
    );
  }
  return <View style={styles.card}>{content}</View>;
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 8,
    alignItems: 'stretch',
    ...masariShadows.card,
  },
  topRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topBadgesWrap: {
    flex: 1,
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  bookmarkBtn: {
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
  bookmarkBtnActive: {
    backgroundColor: masariColors.softSage,
    borderColor: masariColors.primary,
  },
  cardBodyTap: {
    width: '100%',
    gap: 7,
    alignItems: 'stretch',
  },
  categoryPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: masariRadii.pill,
  },
  verifiedChip: {
    alignItems: 'center',
    gap: 4,
  },
  verifiedText: {
    color: masariColors.primary,
    fontSize: 11.5,
  },
  title: {
    fontSize: 16,
    lineHeight: 22,
    color: masariColors.textPrimary,
  },
  metaRow: {
    alignItems: 'center',
    gap: 6,
  },
  metaStripRow: {
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  compBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.softSage,
  },
  compText: {
    color: masariColors.primary,
    fontSize: 11,
  },
  providerText: {
    color: masariColors.primarySecondary,
    flexShrink: 1,
  },
  dot: {
    color: masariColors.textSecondary,
  },
  metaText: {
    color: masariColors.textSecondary,
  },
  violetMeta: {
    color: masariColors.violet,
  },
  deadlineRow: {
    alignItems: 'center',
    gap: 5,
  },
  summary: {
    color: masariColors.textSecondary,
    lineHeight: 20,
  },
  matchReasonBox: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: masariRadii.md,
    backgroundColor: masariColors.softLavender,
  },
  matchReasonText: {
    flex: 1,
    color: masariColors.violet,
    fontSize: 12,
    lineHeight: 16,
  },
  courseReasonText: {
    flex: 1,
    color: masariColors.primary,
    fontSize: 12,
    lineHeight: 16,
  },
  footerActionRow: {
    alignItems: 'center',
    gap: 5,
    paddingTop: 2,
  },
  viewDetailsText: {
    color: masariColors.primary,
    fontSize: 12.5,
  },
  courseProgressWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  courseTrack: {
    flex: 1,
    height: 6,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.softSage,
    overflow: 'hidden',
  },
  courseFill: {
    height: '100%',
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.primary,
  },
  progressPct: {
    color: masariColors.primary,
    fontSize: 12,
  },
});
