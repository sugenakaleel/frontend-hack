import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AppText,
  EmptyState,
  FilterChip,
  ProgressBar,
  SearchBar,
  SectionHeader,
  StatusBadge,
} from '@/components/ui';
import type { AdminCourseRecord, AdminCourseStatus } from '@/features/admin/adminTypes';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

type CourseFilter = 'all' | AdminCourseStatus;

function courseStatusTone(status: AdminCourseStatus): 'success' | 'warning' | 'neutral' {
  switch (status) {
    case 'active':
      return 'success';
    case 'draft':
      return 'warning';
    case 'archived':
    default:
      return 'neutral';
  }
}

export interface AdminCoursesSectionProps {
  readonly courses: readonly AdminCourseRecord[];
}

export function AdminCoursesSection({
  courses,
}: AdminCoursesSectionProps): React.JSX.Element {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CourseFilter>('all');

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (filter !== 'all' && c.status !== filter) return false;
      if (!q) return true;
      return `${c.title} ${c.category} ${c.level}`.toLowerCase().includes(q);
    });
  }, [courses, filter, search]);

  return (
    <View style={styles.root}>
      <SectionHeader title={`Courses & Participation (${filteredCourses.length})`} />

      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder="Search courses by title or category..."
        clearLabel="Clear search"
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}>
        {(
          [
            { key: 'all', label: `All (${courses.length})` },
            { key: 'active', label: 'Active' },
            { key: 'draft', label: 'Draft' },
            { key: 'archived', label: 'Archived' },
          ] as const
        ).map((item) => (
          <FilterChip
            key={item.key}
            label={item.label}
            selected={filter === item.key}
            onPress={() => setFilter(item.key)}
          />
        ))}
      </ScrollView>

      {filteredCourses.length === 0 ? (
        <EmptyState
          icon="book-outline"
          title="No matching courses"
          description="Try clearing the search query or switching status filters."
          actionLabel="Reset filters"
          onAction={() => {
            setSearch('');
            setFilter('all');
          }}
        />
      ) : (
        <View style={styles.listGap}>
          {filteredCourses.map((course) => (
            <View key={course.id} style={[styles.courseCard, masariShadows.card]}>
              <View style={styles.rowBetween}>
                <StatusBadge tone="violet" label={course.category} />
                <StatusBadge
                  tone={courseStatusTone(course.status)}
                  label={course.status.toUpperCase()}
                />
              </View>

              <AppText variant="subtitle" weight="700">
                {course.title}
              </AppText>

              <AppText variant="caption" muted>
                {`${course.level.charAt(0).toUpperCase()}${course.level.slice(1)} · ${course.totalModules} modules · ${course.totalLessons} lessons · ${course.averageStudyHoursPerWeek}h/wk avg`}
              </AppText>

              <View style={styles.metricsRow}>
                <View style={styles.metricPill}>
                  <Ionicons name="people-outline" size={14} color={masariColors.primary} />
                  <AppText variant="caption" weight="700" style={styles.metricText}>
                    {course.enrolledStudents} enrolled
                  </AppText>
                </View>
                <View style={styles.metricPill}>
                  <Ionicons name="flame-outline" size={14} color={masariColors.violet} />
                  <AppText variant="caption" weight="700" style={styles.metricViolet}>
                    {course.activeThisWeek} active this week
                  </AppText>
                </View>
              </View>

              <View style={styles.progressWrap}>
                <View style={styles.rowBetween}>
                  <AppText variant="caption" muted>
                    Average Completion
                  </AppText>
                  <AppText variant="caption" weight="700">
                    {course.completionRate}%
                  </AppText>
                </View>
                <ProgressBar
                  value={course.completionRate}
                  height={7}
                  tone={course.completionRate >= 75 ? 'success' : 'primary'}
                  accessibilityLabel={`${course.title} completion rate`}
                />
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 14,
  },
  filterRow: {
    gap: 8,
  },
  listGap: {
    gap: 12,
  },
  courseCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: masariColors.background,
    borderWidth: 1,
    borderColor: masariColors.border,
    borderRadius: masariRadii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  metricText: {
    color: masariColors.primary,
  },
  metricViolet: {
    color: masariColors.violet,
  },
  progressWrap: {
    gap: 6,
    marginTop: 2,
  },
});
