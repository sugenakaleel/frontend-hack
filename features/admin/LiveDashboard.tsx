import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { z } from 'zod';

import { AppText, SecondaryButton, TouchTarget } from '@/components/ui';
import { UserDetails } from './UserDetails';
import { apiClient, ApiClientError } from '@/services/apiClient';
import { masariColors, masariRadii } from '@/styles/tokens';
import type { AdminDashboardSection } from './adminTypes';

const count = z.number().int().nonnegative();
const snapshot = z.object({
  as_of: z.string(),
  overview: z.object({ accounts: count, signed_in_7d: count, onboarded: count, courses: count, learners: count }),
  users: z.array(z.object({ id: z.string(), name: z.string().nullable(), language: z.string(), onboarding: z.string().nullable(), last_sign_in: z.string() })),
  courses: z.array(z.object({ id: z.string(), goal: z.string(), status: z.string(), generation: z.string() })),
  guidance: z.object({ text: count, voice: count }),
  planner: z.object({ ready: count, pending: count, failed: count }).optional(),
  interviews: z.object({ started: count, completed: count, interrupted: count }).optional(),
});
const pageSize = 25;
type Snapshot = z.infer<typeof snapshot>;

function Card({ title, detail }: { title: string; detail: string }) {
  return <View style={styles.card}><AppText weight="700">{title}</AppText><AppText variant="bodySmall" muted>{detail}</AppText></View>;
}

export function LiveDashboard({ section }: { section: AdminDashboardSection }) {
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [refresh, setRefresh] = useState(0);
  useFocusEffect(useCallback(() => {
    const abort = new AbortController();
    setData(null);
    setError('');
    void apiClient.request<unknown>('/api/v1/admin/dashboard', { query: { offset, limit: pageSize }, signal: abort.signal })
      .then(raw => { if (!abort.signal.aborted) setData(snapshot.parse(raw)); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof ApiClientError && [401, 403].includes(e.status)
        ? 'Admin access is not available for this account.' : 'Could not load live data from the backend.'); });
    return () => abort.abort();
  }, [offset, refresh]));

  if (selected && section === 'users') return <UserDetails id={selected} onBack={() => setSelected(null)} />;
  const reload = () => setRefresh(n => n + 1);
  if (error) return <View style={styles.list}><AppText accessibilityRole="alert">{error}</AppText><SecondaryButton label="Retry" onPress={reload} /></View>;
  if (!data) return <ActivityIndicator accessibilityLabel="Loading admin data" />;
  const { overview: o, guidance } = data;
  const total = section === 'users' ? o.accounts : section === 'courses' ? o.courses : null;
  return <View style={styles.list}>
    <AppText variant="caption" muted>Updated {new Date(data.as_of).toLocaleString()}</AppText>
    {section === 'overview' && <>
      <Card title={String(o.accounts)} detail="Registered accounts (excluding deleted accounts)" />
      <Card title={String(o.courses)} detail="Study courses created" />
      <Card title={String(o.learners)} detail="Distinct course owners" />
    </>}
    {section === 'analytics' && <>
      <Card title={String(o.signed_in_7d)} detail="Accounts that signed in during the last 7 days" />
      <Card title={`${o.onboarded} of ${o.accounts}`} detail="Registered accounts with completed onboarding" />
    </>}
    {section === 'ai_agents' && <>
      <Card title="AI Coach · last 24 hours" detail={guidance.text + guidance.voice === 0 ? 'No saved conversations in this period.' : `${guidance.text} saved text exchanges and ${guidance.voice} saved voice exchanges.`} />
      <Card title="Course planner · current plans" detail={data.planner ? `${data.planner.ready} ready or completed · ${data.planner.pending} waiting or being prepared. ${data.planner.failed ? `${data.planner.failed} failed and need attention.` : 'No plans are currently marked failed.'}` : 'Reporting is not available on this backend version.'} />
      <Card title="Interview coach · started in the last 7 days" detail={data.interviews ? `${data.interviews.started} sessions started. Of those, ${data.interviews.completed} finished and ${data.interviews.interrupted} are marked interrupted.` : 'Reporting is not available on this backend version.'} />
      <AppText variant="caption" muted>These figures come from saved activity, not a live health check. An interrupted interview does not necessarily mean the service failed.</AppText>
    </>}
    {section === 'users' && data.users.map(u => <TouchTarget key={u.id} accessibilityLabel={`View details for ${u.name || 'unnamed account'}`} onPress={() => setSelected(u.id)} style={styles.userRow}>
      <AppText weight="700">{u.name || 'Unnamed account'}</AppText>
      <AppText variant="bodySmall" muted>Last sign-in: {new Date(u.last_sign_in).toLocaleString()}</AppText>
      <AppText variant="bodySmall" weight="600">View account details ›</AppText>
    </TouchTarget>)}
    {section === 'courses' && data.courses.map(c => <Card key={c.id} title={c.goal} detail={`Course: ${c.status} · Generation: ${c.generation}`} />)}
    {total !== null && <>
      <AppText variant="caption">{total === 0 ? 'No records yet.' : `${total} total · Page ${Math.floor(offset / pageSize) + 1}`}</AppText>
      {offset > 0 && <SecondaryButton label="Previous page" onPress={() => setOffset(n => Math.max(0, n - pageSize))} />}
      {offset + pageSize < total && <SecondaryButton label="Next page" onPress={() => setOffset(n => n + pageSize)} />}
    </>}
    <SecondaryButton label="Refresh data" icon="refresh-outline" onPress={reload} />
  </View>;
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  userRow: { alignItems: 'flex-start', padding: 16, gap: 6, backgroundColor: masariColors.surface, borderWidth: 1, borderColor: masariColors.border, borderRadius: masariRadii.lg },
  card: { backgroundColor: masariColors.surface, padding: 16, borderRadius: masariRadii.lg, borderWidth: 1, borderColor: masariColors.border, gap: 6 },
});
