import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { homepageApi } from '@/services/homepageApi';
import { deadlineTime } from '@/services/studentReminderCore';
import { studentReminders } from '@/services/studentReminders';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';

// Use an authenticated snapshot, not optimistic workspace data or another session's cache.
export function StudentReminderSync() {
  const { owner, ready, plan: { lead } } = useSyncExternalStore(studentReminders.subscribe, studentReminders.snapshot, studentReminders.snapshot);
  const saved = useStudentWorkspaceStore(s => s.savedOpportunities);
  const pending = useStudentWorkspaceStore(s => s.pendingBookmarkIds.length);
  const language = usePreferencesStore(s => s.appLanguage);
  const [resume, setResume] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => { if (state === 'active') setResume(x => x + 1); });
    return () => sub.remove();
  }, []);
  useEffect(() => { if (studentReminders.snapshot().owner !== undefined) void studentReminders.refresh(); }, [resume, language]);
  useEffect(() => {
    if (!owner || !ready || !lead || pending) return;
    let current = true;
    void homepageApi.listSavedOpportunities().then(records => {
      if (!current || owner !== studentReminders.snapshot().owner) return;
      const dates = Object.fromEntries(records.flatMap(r => {
        const opp = r.opportunity;
        const at = deadlineTime(opp.application_deadline || opp.deadline);
        return at && r.freshness_status !== 'stale' && !['expired', 'closed', 'cancelled'].includes(opp.effective_status || opp.lifecycle_status || '') ? [[r.opportunity_id, at]] : [];
      }));
      void studentReminders.deadlines(owner, dates);
    }).catch(() => { if (current) studentReminders.deadlineSyncFailed(owner); });
    return () => { current = false; };
  }, [owner, ready, lead, saved, pending, resume]);
  return null;
}
