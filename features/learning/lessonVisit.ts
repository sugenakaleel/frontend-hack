import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { LessonVisit } from './lessonNavigation';

const storageKey = (owner: string) => `masari.learning.visit.v1:${owner}`;
export function useLessonVisit(owner: string) {
  return useQuery({ queryKey: ['lesson-visit', owner], enabled: !!owner, staleTime: Infinity, queryFn: async (): Promise<LessonVisit | null> => {
    try {
      const raw = await AsyncStorage.getItem(storageKey(owner));
      const value = raw ? JSON.parse(raw) : null;
      return typeof value?.jid === 'string' && typeof value?.tid === 'string' ? { jid: value.jid, tid: value.tid } : null;
    } catch { return null; }
  }});
}
export function useRememberLesson(owner: string, jid?: string, tid?: string) {
  const client = useQueryClient();
  useEffect(() => {
    if (!owner || !jid || !tid) return;
    const visit = { jid, tid };
    client.setQueryData(['lesson-visit', owner], visit);
    void AsyncStorage.setItem(storageKey(owner), JSON.stringify(visit)).catch(() => {});
  }, [owner, jid, tid, client]);
}
