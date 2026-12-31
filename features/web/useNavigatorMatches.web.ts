import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import { profileRecommendationKey } from '@/services/profileEditing';
import type { MasariStudentProfile } from '@/types/onboarding';
import { navigatorMatches, type Programme } from './navigatorMatches';

export function useNavigatorMatches(uid:string|undefined,profile:MasariStudentProfile|null) {
  const query=useQuery({queryKey:['web-navigator',uid,profile && profileRecommendationKey({...profile})],enabled:!!uid && !!profile,
    queryFn:()=>apiClient.request<{opportunities:Programme[]}>('/api/v1/nafis-navigator/opportunities'),staleTime:60000});
  const items=useMemo(()=>navigatorMatches(query.data?.opportunities??[],profile),[query.data,profile]);
  return {items,query};
}
