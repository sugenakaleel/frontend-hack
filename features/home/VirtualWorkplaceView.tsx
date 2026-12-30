import { Ionicons } from '@expo/vector-icons';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import {
  AppText,
  EmptyState,
  FilterChip,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
  SectionHeader,
  StatCard,
  StatusBadge,
} from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';
import {
  computeAchievementBadges,
  DEFAULT_OFFICE_STATE,
  OFFICE_CATALOG,
  type Action,
  type ActivityState,
  type OfficeSlot,
  type TaskCategory,
} from './careerActivities';

export interface VirtualWorkplaceViewProps {
  readonly state: ActivityState;
  readonly locked: boolean;
  readonly onDispatch: (action: Action) => void;
}

type WorkplaceSection = 'office' | 'customize' | 'tasks' | 'profile';

const TASK_CATEGORIES: readonly {
  readonly key: TaskCategory;
  readonly labelEn: string;
  readonly labelAr: string;
}[] = [
  { key: 'learning', labelEn: 'Learning', labelAr: 'التعلم' },
  { key: 'practice', labelEn: 'Practice', labelAr: 'التدريب' },
  { key: 'interview', labelEn: 'Interview Prep', labelAr: 'تحضير المقابلات' },
  { key: 'workplace', labelEn: 'Workplace', labelAr: 'بيئة العمل' },
];

const OFFICE_SLOTS: readonly {
  readonly key: OfficeSlot;
  readonly labelEn: string;
  readonly labelAr: string;
}[] = [
  { key: 'theme', labelEn: 'Themes', labelAr: 'السمات' },
  { key: 'desk', labelEn: 'Desks', labelAr: 'المكاتب' },
  { key: 'chair', labelEn: 'Chairs', labelAr: 'الكراسي' },
  { key: 'monitor', labelEn: 'Monitors', labelAr: 'الشاشات' },
  { key: 'lamp', labelEn: 'Lamps', labelAr: 'الإضاءة' },
  { key: 'plant', labelEn: 'Plants', labelAr: 'النباتات' },
  { key: 'decor', labelEn: 'Decor', labelAr: 'الديكور' },
];

export function VirtualWorkplaceView({
  state,
  locked,
  onDispatch,
}: VirtualWorkplaceViewProps): React.JSX.Element {
  const { isRTL, rowDirection, textAlignStart } = useAppLocale();
  const router = useRouter();
  const c = (en: string, ar: string) => (isRTL ? ar : en);

  const [section, setSection] = useState<WorkplaceSection>('office');
  const [selectedSlot, setSelectedSlot] = useState<OfficeSlot>('theme');
  const [draft, setDraft] = useState('');
  const [taskCategory, setTaskCategory] = useState<TaskCategory>('workplace');
  const [filterCategory, setFilterCategory] = useState<'all' | TaskCategory>('all');
  const [energyBanner, setEnergyBanner] = useState<string | null>(null);

  const findItem = (id: string) => OFFICE_CATALOG.find((item) => item.id === id);
  const equippedTheme = findItem(state.office.equippedBySlot.theme) ?? OFFICE_CATALOG[0]!;
  const equippedDesk = findItem(state.office.equippedBySlot.desk);
  const equippedChair = findItem(state.office.equippedBySlot.chair);
  const equippedMonitor = findItem(state.office.equippedBySlot.monitor);
  const equippedLamp = findItem(state.office.equippedBySlot.lamp);
  const equippedPlant = findItem(state.office.equippedBySlot.plant);
  const equippedDecor = findItem(state.office.equippedBySlot.decor);

  const totalUnlockable = OFFICE_CATALOG.filter(
    (i) => !DEFAULT_OFFICE_STATE.ownedItemIds.includes(i.id),
  ).length;
  const ownedCustomCount = state.office.ownedItemIds.filter(
    (id) => !DEFAULT_OFFICE_STATE.ownedItemIds.includes(id),
  ).length;
  const customizationProgress =
    totalUnlockable > 0 ? ownedCustomCount / totalUnlockable : 1;

  const completedTasks = state.tasks.filter((t) => t.done).length;
  const pendingTasks = state.tasks.length - completedTasks;
  const badges = useMemo(() => computeAchievementBadges(state), [state]);
  const earnedBadges = badges.filter((b) => b.earned);
  const careerLevel = Math.floor(state.xp / 120) + 1;

  const visibleTasks = state.tasks.filter((t) =>
    filterCategory === 'all' ? true : (t.category ?? 'workplace') === filterCategory,
  );

  const slotItems = OFFICE_CATALOG.filter((item) => item.slot === selectedSlot);

  const handleAddTask = () => {
    const clean = draft.trim();
    if (!clean || locked) return;
    onDispatch({
      type: 'add',
      id: randomUUID(),
      title: clean,
      category: taskCategory,
    });
    setDraft('');
  };

  const handleToggleTask = (taskId: string, wasDone: boolean) => {
    onDispatch({ type: 'toggle', id: taskId });
    if (!wasDone && !state.awardedActivityIds.includes(`task:${taskId}`)) {
      setEnergyBanner(
        c(
          'Task completed! +1 Play Energy & +10 XP awarded.',
          'تم إنجاز المهمة! حصلت على +1 طاقة لعب و+10 خبرة.',
        ),
      );
    }
  };

  return (
    <View style={styles.root}>
      {/* Top Wallet & Office Bar */}
      <View style={[styles.topStatsRow, { flexDirection: rowDirection }]}>
        <View style={styles.flexOne}>
          <StatCard
            label={c('Masari Coins', 'عملات مساري')}
            value={String(state.coins)}
            icon="cash-outline"
            tone="violet"
          />
        </View>
        <View style={styles.flexOne}>
          <StatCard
            label={c('Play Energy', 'طاقة اللعب')}
            value={String(state.playEnergy)}
            icon="flash-outline"
            tone="primary"
          />
        </View>
        <View style={styles.flexOne}>
          <StatCard
            label={c('Career Lv', 'المستوى')}
            value={`Lv ${careerLevel}`}
            icon="ribbon-outline"
            tone="primary"
          />
        </View>
      </View>

      {/* Section Switcher */}
      <View style={[styles.tabRow, { flexDirection: rowDirection }]}>
        {(
          [
            ['office', c('My Office', 'مكتبي')],
            ['customize', c('Customize', 'التخصيص')],
            ['tasks', c('My Tasks', 'مهامي')],
            ['profile', c('Career', 'إنجازاتي')],
          ] as const
        ).map(([key, label]) => (
          <FilterChip
            key={key}
            label={label}
            selected={section === key}
            onPress={() => setSection(key)}
          />
        ))}
      </View>

      {section === 'office' ? (
        <View style={styles.sectionBody}>
          <SectionHeader title={c('My Virtual Office', 'مكتبي الافتراضي')} />
          <AppText variant="bodySmall" muted>
            {c(`Theme: ${equippedTheme.nameEn}`, `السمة: ${equippedTheme.nameAr}`)}
          </AppText>

          {/* Interactive Layered Office Stage */}
          <View
            style={[
              styles.officeStage,
              { backgroundColor: equippedTheme.accentColor },
            ]}>
            <View style={[styles.officeWallRow, { flexDirection: rowDirection }]}>
              <View style={styles.wallBadge}>
                <Ionicons
                  name={equippedTheme.icon as keyof typeof Ionicons.glyphMap}
                  size={16}
                  color={masariColors.primary}
                />
                <AppText variant="caption" weight="700" style={{ color: masariColors.primary }}>
                  {c(equippedTheme.nameEn, equippedTheme.nameAr)}
                </AppText>
              </View>
              {equippedDecor && equippedDecor.id !== 'decor-none' ? (
                <View style={styles.decorFrame}>
                  <Ionicons name="ribbon" size={16} color={masariColors.violet} />
                  <AppText variant="caption" weight="600">
                    {c(equippedDecor.nameEn, equippedDecor.nameAr)}
                  </AppText>
                </View>
              ) : null}
            </View>

            <View style={styles.deskAssembly}>
              <View style={styles.deskTopItems}>
                {equippedLamp && equippedLamp.id !== 'lamp-none' ? (
                  <View style={styles.deskProp}>
                    <Ionicons name="bulb" size={22} color="#D97706" />
                  </View>
                ) : null}
                <View style={styles.monitorProp}>
                  <Ionicons
                    name={
                      (equippedMonitor?.icon as keyof typeof Ionicons.glyphMap) ??
                      'laptop-outline'
                    }
                    size={36}
                    color={equippedMonitor?.accentColor ?? masariColors.textPrimary}
                  />
                </View>
                {equippedPlant && equippedPlant.id !== 'plant-none' ? (
                  <View style={styles.deskProp}>
                    <Ionicons name="leaf" size={22} color="#15803D" />
                  </View>
                ) : null}
              </View>

              <View
                style={[
                  styles.deskSurface,
                  { backgroundColor: equippedDesk?.accentColor ?? '#D6B89C' },
                ]}
              />

              <View style={styles.chairPill}>
                <Ionicons
                  name="accessibility-outline"
                  size={18}
                  color={equippedChair?.accentColor ?? masariColors.textSecondary}
                />
                <AppText variant="caption" weight="600">
                  {equippedChair ? c(equippedChair.nameEn, equippedChair.nameAr) : ''}
                </AppText>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <View style={[styles.rowBetween, { flexDirection: rowDirection }]}>
              <AppText variant="bodySmall" weight="700">
                {c('Office Customization Progress', 'تقدم تخصيص المكتب')}
              </AppText>
              <StatusBadge
                label={`${ownedCustomCount}/${totalUnlockable}`}
                tone="primary"
              />
            </View>
            <ProgressBar value={customizationProgress * 100} tone="primary" />
            <View style={[styles.actionsRow, { flexDirection: rowDirection }]}>
              <PrimaryButton
                compact
                label={c('Customize Desk', 'تخصيص المكتب')}
                icon="color-wand-outline"
                onPress={() => setSection('customize')}
                style={styles.flexOne}
              />
              <SecondaryButton
                compact
                label={c('Earn Coins in Game Zone', 'اكسب عملات من الألعاب')}
                icon="trophy-outline"
                onPress={() => router.push('/(app)/rewards')}
                style={styles.flexOne}
              />
            </View>
          </View>

          <View style={styles.card}>
            <AppText variant="subtitle" weight="700">
              {c('Career Shortcuts', 'اختصارات المسار')}
            </AppText>
            <View style={[styles.actionsRow, { flexDirection: rowDirection }]}>
              <SecondaryButton
                compact
                icon="mic-outline"
                label={c('Mock Interviews', 'المقابلات التجريبية')}
                onPress={() => router.push('/(app)/interviews')}
                style={styles.flexOne}
              />
              <SecondaryButton
                compact
                icon="briefcase-outline"
                label={c('Workplace Lab', 'مختبر العمل')}
                onPress={() => router.push('/(app)/workplace-lab')}
                style={styles.flexOne}
              />
            </View>
          </View>
        </View>
      ) : null}

      {section === 'customize' ? (
        <View style={styles.sectionBody}>
          <SectionHeader title={c('Desk & Office Customization', 'تخصيص المكتب والسمات')} />
          <AppText variant="bodySmall" muted>
            {c(
              `Available balance: ${state.coins} Masari Coins`,
              `رصيدك المتاح: ${state.coins} عملة مساري`,
            )}
          </AppText>
          <View style={[styles.tabRow, { flexDirection: rowDirection }]}>
            {OFFICE_SLOTS.map((slot) => (
              <FilterChip
                key={slot.key}
                label={c(slot.labelEn, slot.labelAr)}
                selected={selectedSlot === slot.key}
                onPress={() => setSelectedSlot(slot.key)}
              />
            ))}
          </View>

          <View style={styles.catalogList}>
            {slotItems.map((item) => {
              const owned = state.office.ownedItemIds.includes(item.id);
              const equipped = state.office.equippedBySlot[item.slot] === item.id;
              const canAfford = state.coins >= item.cost;

              return (
                <View
                  key={item.id}
                  style={[styles.card, equipped ? styles.equippedCard : null]}>
                  <View style={[styles.itemHeader, { flexDirection: rowDirection }]}>
                    <View
                      style={[
                        styles.itemIcon,
                        { backgroundColor: `${item.accentColor}22` },
                      ]}>
                      <Ionicons
                        name={item.icon as keyof typeof Ionicons.glyphMap}
                        size={22}
                        color={masariColors.primary}
                      />
                    </View>
                    <View style={styles.flexOne}>
                      <AppText variant="subtitle" weight="700">
                        {c(item.nameEn, item.nameAr)}
                      </AppText>
                      <AppText variant="bodySmall" muted>
                        {c(item.descriptionEn, item.descriptionAr)}
                      </AppText>
                    </View>
                    {equipped ? (
                      <StatusBadge label={c('Equipped', 'مُجهّز')} tone="success" />
                    ) : owned ? (
                      <StatusBadge label={c('Owned', 'مملوك')} tone="primary" />
                    ) : (
                      <StatusBadge
                        label={c(`${item.cost} Coins`, `${item.cost} عملة`)}
                        tone="warning"
                      />
                    )}
                  </View>

                  {!equipped ? (
                    owned ? (
                      <SecondaryButton
                        compact
                        disabled={locked}
                        label={c('Equip Item', 'تجهيز العنصر')}
                        icon="checkmark-circle-outline"
                        onPress={() =>
                          onDispatch({ type: 'equipOfficeItem', itemId: item.id })
                        }
                      />
                    ) : (
                      <PrimaryButton
                        compact
                        disabled={locked || !canAfford}
                        label={
                          canAfford
                            ? c(`Unlock for ${item.cost} Coins`, `افتح مقابل ${item.cost} عملة`)
                            : c(
                                `Need ${item.cost - state.coins} more Coins`,
                                `تحتاج ${item.cost - state.coins} عملة إضافية`,
                              )
                        }
                        icon="lock-open-outline"
                        onPress={() =>
                          onDispatch({ type: 'buyOfficeItem', itemId: item.id })
                        }
                      />
                    )
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {section === 'tasks' ? (
        <View style={styles.sectionBody}>
          <SectionHeader title={c('Career & Workplace Tasks', 'المهام المهنية ومهام المكتب')} />
          <AppText variant="bodySmall" muted>
            {c(
              'Complete tasks to earn +1 Play Energy per task for the Game Zone.',
              'أكمل المهام لكسب +1 طاقة لعب لكل مهمة في ساحة الألعاب.',
            )}
          </AppText>

          <View style={[styles.topStatsRow, { flexDirection: rowDirection }]}>
            <View style={styles.flexOne}>
              <StatCard
                label={c('Completed', 'مكتملة')}
                value={String(completedTasks)}
                icon="checkmark-done-outline"
                tone="primary"
              />
            </View>
            <View style={styles.flexOne}>
              <StatCard
                label={c('Pending', 'قيد التنفيذ')}
                value={String(pendingTasks)}
                icon="hourglass-outline"
                tone="violet"
              />
            </View>
          </View>

          {energyBanner ? (
            <View style={styles.energyToast}>
              <Ionicons name="flash" size={18} color={masariColors.success} />
              <AppText variant="bodySmall" weight="600" style={{ flex: 1 }}>
                {energyBanner}
              </AppText>
            </View>
          ) : null}

          <View style={styles.card}>
            <AppText variant="bodySmall" weight="700">
              {c('Add New Task', 'إضافة مهمة جديدة')}
            </AppText>
            <View style={[styles.tabRow, { flexDirection: rowDirection }]}>
              {TASK_CATEGORIES.map((cat) => (
                <FilterChip
                  key={cat.key}
                  label={c(cat.labelEn, cat.labelAr)}
                  selected={taskCategory === cat.key}
                  onPress={() => setTaskCategory(cat.key)}
                />
              ))}
            </View>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              editable={!locked}
              maxLength={240}
              accessibilityLabel={c('New task', 'مهمة جديدة')}
              placeholder={c(
                'Example: Practise 2 mock interview answers',
                'مثال: التدرّب على إجابتين لمقابلة عمل',
              )}
              placeholderTextColor={masariColors.textSecondary}
              style={[styles.input, { textAlign: textAlignStart }]}
            />
            <PrimaryButton
              disabled={locked || !draft.trim()}
              label={c('Add Task', 'إضافة مهمة')}
              icon="add-circle-outline"
              onPress={handleAddTask}
            />
          </View>

          <View style={[styles.tabRow, { flexDirection: rowDirection }]}>
            <FilterChip
              label={c('All', 'الكل')}
              selected={filterCategory === 'all'}
              onPress={() => setFilterCategory('all')}
            />
            {TASK_CATEGORIES.map((cat) => (
              <FilterChip
                key={cat.key}
                label={c(cat.labelEn, cat.labelAr)}
                selected={filterCategory === cat.key}
                onPress={() => setFilterCategory(cat.key)}
              />
            ))}
          </View>

          {visibleTasks.length === 0 ? (
            <EmptyState
              icon="clipboard-outline"
              title={c('No tasks in this category', 'لا توجد مهام في هذا التصنيف')}
              description={c(
                'Add a small learning, interview, or workplace task above to earn Play Energy when you check it off.',
                'أضف مهمة تعليمية أو تدريبية أعلاه لكسب طاقة اللعب عند إنجازها.',
              )}
            />
          ) : (
            <View style={styles.catalogList}>
              {visibleTasks.map((task) => {
                const catMeta = TASK_CATEGORIES.find(
                  (x) => x.key === (task.category ?? 'workplace'),
                );
                return (
                  <View key={task.id} style={styles.card}>
                    <View style={[styles.rowBetween, { flexDirection: rowDirection }]}>
                      <StatusBadge
                        label={catMeta ? c(catMeta.labelEn, catMeta.labelAr) : ''}
                        tone={task.done ? 'success' : 'neutral'}
                      />
                      {task.done ? (
                        <StatusBadge label="+1⚡" tone="primary" />
                      ) : null}
                    </View>
                    <SecondaryButton
                      label={task.title}
                      icon={task.done ? 'checkbox-outline' : 'square-outline'}
                      disabled={locked}
                      onPress={() => handleToggleTask(task.id, task.done)}
                    />
                    <SecondaryButton
                      compact
                      destructive
                      label={c('Remove', 'إزالة')}
                      disabled={locked}
                      onPress={() => onDispatch({ type: 'delete', id: task.id })}
                    />
                  </View>
                );
              })}
            </View>
          )}
        </View>
      ) : null}

      {section === 'profile' ? (
        <View style={styles.sectionBody}>
          <SectionHeader title={c('Career Profile & Achievements', 'الملف المهني والإنجازات')} />
          <AppText variant="bodySmall" muted>
            {c(
              'Synced locally with your Masari Game Zone and learning practice.',
              'متزامن محلياً مع ساحة ألعاب مساري وتدريبك.',
            )}
          </AppText>
          <View style={[styles.topStatsRow, { flexDirection: rowDirection }]}>
            <View style={styles.flexOne}>
              <StatCard
                label={c('Total XP', 'إجمالي الخبرة')}
                value={String(state.xp)}
                icon="star-outline"
                tone="violet"
              />
            </View>
            <View style={styles.flexOne}>
              <StatCard
                label={c('Badges Earned', 'الشارات المكتسبة')}
                value={`${earnedBadges.length}/${badges.length}`}
                icon="trophy-outline"
                tone="primary"
              />
            </View>
          </View>

          <View style={styles.catalogList}>
            {badges.map((badge) => (
              <View
                key={badge.id}
                style={[
                  styles.card,
                  badge.earned ? styles.equippedCard : null,
                ]}>
                <View style={[styles.rowBetween, { flexDirection: rowDirection }]}>
                  <View style={[styles.itemHeader, { flexDirection: rowDirection, flex: 1 }]}>
                    <Ionicons
                      name={badge.icon as keyof typeof Ionicons.glyphMap}
                      size={20}
                      color={badge.earned ? masariColors.primary : masariColors.textSecondary}
                    />
                    <AppText variant="subtitle" weight="700">
                      {c(badge.titleEn, badge.titleAr)}
                    </AppText>
                  </View>
                  <StatusBadge
                    label={badge.earned ? c('Earned', 'مكتسبة') : c('Locked', 'مقفلة')}
                    tone={badge.earned ? 'success' : 'neutral'}
                  />
                </View>
                <AppText variant="bodySmall" muted>
                  {c(badge.descriptionEn, badge.descriptionAr)}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 14,
  },
  flexOne: {
    flex: 1,
  },
  topStatsRow: {
    gap: 10,
  },
  tabRow: {
    flexWrap: 'wrap',
    gap: 8,
  },
  sectionBody: {
    gap: 12,
  },
  officeStage: {
    borderRadius: masariRadii.xl,
    borderWidth: 1.5,
    borderColor: masariColors.border,
    padding: 16,
    minHeight: 210,
    justifyContent: 'space-between',
    ...masariShadows.card,
  },
  officeWallRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  wallBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.86)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: masariRadii.pill,
  },
  decorFrame: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: masariRadii.md,
    borderWidth: 1,
    borderColor: '#DDD3F7',
  },
  deskAssembly: {
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
  },
  deskTopItems: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 18,
  },
  deskProp: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monitorProp: {
    width: 72,
    height: 52,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: masariColors.border,
  },
  deskSurface: {
    width: '92%',
    height: 18,
    borderRadius: 8,
  },
  chairPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.86)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: masariRadii.pill,
  },
  card: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 14,
    gap: 10,
  },
  equippedCard: {
    borderColor: masariColors.primary,
    backgroundColor: '#F5FBF9',
  },
  rowBetween: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  actionsRow: {
    gap: 10,
  },
  catalogList: {
    gap: 10,
  },
  itemHeader: {
    alignItems: 'center',
    gap: 10,
  },
  itemIcon: {
    width: 44,
    height: 44,
    borderRadius: masariRadii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    padding: 12,
    color: masariColors.textPrimary,
    borderWidth: 1,
    borderColor: masariColors.borderStrong,
    borderRadius: masariRadii.md,
    backgroundColor: masariColors.surfaceSubtle,
  },
  energyToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: masariColors.successBg,
    borderWidth: 1,
    borderColor: '#C5E6CF',
    borderRadius: masariRadii.md,
    padding: 12,
  },
});
