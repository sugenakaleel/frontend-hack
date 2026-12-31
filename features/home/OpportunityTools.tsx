import { useEffect, useState } from 'react';
import { AppState, Linking, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { AppText, SecondaryButton } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { apiClient } from '@/services/apiClient';
import { homepageApi, isOpportunityVerified } from '@/services/homepageApi';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';

import { profileRecommendationKey } from '@/services/profileEditing';
import { forEducation } from './educationFit';
import { exploreKind } from './opportunityFeed';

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
  verification_status?: string;
  source_retrieval_status?: string;
  source_url?: string;
  application_url?: string;
  deadline?: string;
};
export function NafisProgrammes({compact=false,search='',onSeeAll}:{compact?:boolean;search?:string;onSeeAll?:()=>void} = {}) {
  const { isRTL } = useAppLocale();
  const owner = useStudentWorkspaceStore((s) => s.ownerUid);
  const profileKey = useStudentWorkspaceStore(s => s.profile ? profileRecommendationKey({...s.profile}) : '');
  const result = useQuery({
    queryKey: ['nafis-programmes', owner, profileKey],
    queryFn: () =>
      apiClient.request<{ opportunities: Programme[] }>(
        '/api/v1/nafis-navigator/opportunities',
      ),
    enabled: !!owner,
  });
  const [linkError, setLinkError] = useState(false);
  const matches = result.data?.opportunities.filter(p => ['active','recurring'].includes(p.status) && p.verification_status === 'verified' && p.source_retrieval_status === 'success' && p.title.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <View style={{ gap: 8 }}>
      <AppText variant="subtitle" weight="700">
        {isRTL ? 'برامج نافس' : 'Nafis Programmes'}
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
      {matches?.length === 0 && (
        <AppText>
          {isRTL
            ? 'لا تتوفر برامج موثقة حالياً.'
            : 'No verified programmes are currently listed.'}
        </AppText>
      )}
      {linkError && <AppText accessibilityRole="alert">{isRTL?'تعذّر فتح الرابط الرسمي.':'Could not open the official application link.'}</AppText>}
      {compact && !!matches?.length && onSeeAll && <SecondaryButton compact label={isRTL?'عرض برامج نافس':'Browse Nafis programmes'} onPress={onSeeAll}/>}
      {(compact ? matches?.slice(0,1) : matches)?.map((p) => (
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
          {p.source_url?.startsWith('https://') && <SecondaryButton compact label={isRTL?'عرض المصدر الرسمي':'View official source'} onPress={()=>void Linking.openURL(p.source_url!).catch(()=>setLinkError(true))}/>}
          {p.status === 'active' &&
            p.application_url?.startsWith('https://') && (
              <SecondaryButton
                label={
                  isRTL ? 'فتح طلب التقديم الرسمي' : 'Open official application'
                }
                onPress={() =>
                  void Linking.openURL(p.application_url!).catch(() => setLinkError(true))
                }
              />
            )}
        </View>
      ))}
    </View>
  );
}

export function UniversityScholarships({
  onBrowseExplore,
}: {
  readonly onBrowseExplore?: () => void;
} = {}) {
  const { isRTL } = useAppLocale();
  const owner = useStudentWorkspaceStore((s) => s.ownerUid);
  const recommended = useStudentWorkspaceStore((s) => s.recommendedOpportunities);
  const loading = useStudentWorkspaceStore((s) => s.loadingRecommendations);
  const [linkError, setLinkError] = useState(false);

  const scholarships = owner
    ? recommended.filter(
        (item) => exploreKind(item) === 'scholarship' && isOpportunityVerified(item),
      )
    : [];

  return (
    <View style={{ gap: 8 }}>
      <AppText variant="subtitle" weight="700">
        {isRTL ? 'المنح الدراسية الجامعية' : 'University Scholarships'}
      </AppText>
      {loading && scholarships.length === 0 ? (
        <AppText>{isRTL ? 'جارٍ التحميل…' : 'Loading…'}</AppText>
      ) : null}
      {linkError ? (
        <AppText accessibilityRole="alert">
          {isRTL ? 'تعذّر فتح الرابط الرسمي.' : 'Could not open the official link.'}
        </AppText>
      ) : null}
      {!loading && scholarships.length === 0 ? (
        <AppText>
          {isRTL
            ? 'لا تتوفر منح دراسية جامعية موثقة حالياً.'
            : 'No verified university scholarships are currently listed.'}
        </AppText>
      ) : null}
      {scholarships.map((item) => {
        const officialLink =
          item.application_url || item.official_url || item.source_url || item.url;
        const org = item.organization || item.provider || item.employer;
        const deadline = item.application_deadline || item.deadline;
        return (
          <View key={item.id} style={{ gap: 4 }}>
            <AppText weight="700">{item.title}</AppText>
            {org ? <AppText>{org}</AppText> : null}
            {deadline ? (
              <AppText>
                {isRTL ? `الموعد النهائي: ${deadline}` : `Deadline: ${deadline}`}
              </AppText>
            ) : null}
            {officialLink?.startsWith('https://') ? (
              <SecondaryButton
                compact
                label={isRTL ? 'عرض المنحة الرسمية' : 'View official scholarship'}
                onPress={() =>
                  void Linking.openURL(officialLink).catch(() => setLinkError(true))
                }
              />
            ) : null}
          </View>
        );
      })}
      {onBrowseExplore ? (
        <SecondaryButton
          compact
          label={isRTL ? 'تصفح المنح في الاستكشاف' : 'Browse scholarships in Explore'}
          onPress={onBrowseExplore}
        />
      ) : null}
    </View>
  );
}
