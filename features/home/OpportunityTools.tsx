import { useEffect, useState } from 'react';
import { AppState, Linking, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { AppText, SecondaryButton } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { apiClient } from '@/services/apiClient';
import { homepageApi } from '@/services/homepageApi';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';

import { forEducation } from './educationFit';

export function OpportunityWatch() {
  const { isRTL } = useAppLocale();
  const owner = useStudentWorkspaceStore((s) => s.ownerUid);
  const level = useStudentWorkspaceStore(s => s.profile?.education_level);
  const [watch, setWatch] = useState(false);
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) =>
      setActive(state === 'active'),
    );
    return () => sub.remove();
  }, []);
  const result = useQuery({
    queryKey: ['watch-matches', owner],
    queryFn: () => homepageApi.listRecommendedOpportunities(5),
    enabled: !!owner && active && watch,
    refetchInterval: watch && active ? 60000 : false,
  });
  return (
    <View style={{ gap: 8 }}>
      <SecondaryButton
        label={
          watch
            ? isRTL
              ? 'إيقاف متابعة الفرص'
              : 'Stop watching matches'
            : isRTL
              ? 'متابعة آخر الفرص'
              : 'Watch latest matches'
        }
        onPress={() => setWatch(!watch)}
      />
      {watch && (
        <>
          <AppText>
            {isRTL
              ? 'تُحدّث فرصك كل دقيقة أثناء عرض هذه الشاشة.'
              : 'Your matched feed refreshes every minute while this screen is open.'}
          </AppText>
          {result.error && (
            <AppText accessibilityRole="alert">{result.error.message}</AppText>
          )}
          {forEducation(result.data?.results ?? [],level).map((o) => (
            <AppText key={o.id}>{o.title}</AppText>
          ))}
          {result.data && forEducation(result.data.results,level).length === 0 && (
            <AppText>
              {isRTL ? 'لا توجد مطابقات حالياً.' : 'No current matches.'}
            </AppText>
          )}
        </>
      )}
    </View>
  );
}

type Programme = {
  id: string;
  title: string;
  status: string;
  application_url?: string;
  deadline?: string;
};
export function NafisProgrammes() {
  const { isRTL } = useAppLocale();
  const owner = useStudentWorkspaceStore((s) => s.ownerUid);
  const result = useQuery({
    queryKey: ['nafis-programmes', owner],
    queryFn: () =>
      apiClient.request<{ opportunities: Programme[] }>(
        '/api/v1/nafis-navigator/opportunities',
      ),
    enabled: !!owner,
  });
  return (
    <View style={{ gap: 8 }}>
      <AppText variant="subtitle">
        {isRTL ? 'برامج نافس الموثقة' : 'Verified Nafis programmes'}
      </AppText>
      {result.isPending && (
        <AppText>{isRTL ? 'جارٍ التحميل…' : 'Loading…'}</AppText>
      )}
      {result.error && (
        <>
          <AppText accessibilityRole="alert">{result.error.message}</AppText>
          <SecondaryButton
            label={isRTL ? 'إعادة المحاولة' : 'Retry'}
            onPress={() => void result.refetch()}
          />
        </>
      )}
      {result.data?.opportunities.length === 0 && (
        <AppText>
          {isRTL
            ? 'لا تتوفر برامج موثقة حالياً.'
            : 'No verified programmes are currently listed.'}
        </AppText>
      )}
      {result.data?.opportunities.map((p) => (
        <View key={p.id} style={{ gap: 4 }}>
          <AppText weight="700">{p.title}</AppText>
          <AppText>
            {p.status === 'active'
              ? isRTL
                ? 'نشط'
                : 'Active'
              : isRTL
                ? 'برنامج دوري، تحقق من مواعيد التقديم'
                : 'Recurring programme; check the application window'}
          </AppText>
          {p.status === 'active' &&
            p.application_url?.startsWith('https://') && (
              <SecondaryButton
                label={
                  isRTL ? 'فتح طلب التقديم الرسمي' : 'Open official application'
                }
                onPress={() =>
                  void Linking.openURL(p.application_url!).catch(() => {})
                }
              />
            )}
        </View>
      ))}
    </View>
  );
}
