import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';
import { AppText, FilterChip, PrimaryButton, SecondaryButton } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { apiClient } from '@/services/apiClient';
import { masariColors, masariRadii } from '@/styles/tokens';
import { brandingCopy } from './copy';
import { createCvClient, parseTerms, type Analysis, type Evidence, type Match, type Version, type VersionDetail } from './cvClient';
import { savePrivateFile } from './privateFiles';
import { useBrandingAction } from './useBrandingAction';

import { ProfileCvExport } from './ProfileCvExport';
import type { MasariStudentProfile } from '@/types/onboarding';

const cv = createCvClient(apiClient);
const privateQuery = { gcTime: 0, retry: false } as const;

function QueryError({ retry }: { retry: () => void }) {
  const c = brandingCopy[useAppLocale().language];
  return <><AppText accessibilityRole="alert">{c.fail}</AppText><SecondaryButton compact label={c.retry} onPress={retry} /></>;
}

export function CvWorkspace({ owner, initialRole, manage, profile }: { profile: MasariStudentProfile | null; owner: string; initialRole: string; manage: () => void }) {
  const locale = useAppLocale(), c = brandingCopy[locale.language];
  const [selected, select] = useState('');
  const documents = useQuery({ ...privateQuery, queryKey: ['branding', owner, 'documents'], queryFn: cv.documents });
  const docs = documents.data?.documents ?? [];
  const id = docs.find(d => d.document_id === selected)?.document_id ?? docs[0]?.document_id;
  return <View style={styles.group}>
    <AppText weight="700">{c.docs}</AppText>
    {documents.isPending ? <ActivityIndicator /> : documents.isError ? <QueryError retry={() => void documents.refetch()} /> : docs.length === 0 ? <AppText>{c.empty}</AppText> : null}
    <View style={[styles.row, { flexDirection: locale.rowDirection }]}>{docs.map(d => <FilterChip key={d.document_id} label={d.original_filename} selected={id === d.document_id} onPress={() => select(d.document_id)} />)}</View>
    <SecondaryButton compact label={c.manage} onPress={manage} />
    {id ? <DocumentTools profile={profile} key={id} owner={owner} id={id} initialRole={initialRole} /> : null}
  </View>;
}

function DocumentTools({ owner, id, initialRole, profile }: { profile: MasariStudentProfile | null; owner: string; id: string; initialRole: string }) {
  const locale = useAppLocale(), c = brandingCopy[locale.language];
  const client = useQueryClient();
  const base = ['branding', owner, id];
  const analyses = useQuery({ ...privateQuery, queryKey: [...base, 'analyses'], queryFn: () => cv.analyses(id) });
  const versions = useQuery({ ...privateQuery, queryKey: [...base, 'versions'], queryFn: () => cv.versions(id) });
  const evidence = useQuery({ ...privateQuery, queryKey: [...base, 'evidence'], queryFn: () => cv.evidence(id) });
  const [role, setRole] = useState(initialRole), [termsText, setTerms] = useState(''), [jd, setJd] = useState('');
  const [detail, setDetail] = useState<VersionDetail | null>(null), [match, setMatch] = useState<Match | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const terms = parseTerms(termsText);
  const invalidTerms = terms.length > 40 || terms.some(term => term.length > 80);
  const a = useBrandingAction(c.fail);
  const analysis = analyses.data?.analyses[0];
  const field = (label: string, value: string, update: (s: string) => void, maxLength: number, multiline = false) => <View style={styles.field}>
    <AppText variant="caption" weight="700">{label}</AppText><TextInput accessibilityLabel={label} style={[styles.input, { textAlign: locale.textAlignStart }]} editable={!a.busy} {...{ value, onChangeText: update, maxLength, multiline }} />
  </View>;
  const action = (label: string, fn: () => Promise<void>, disabled = false) => <SecondaryButton compact label={label} disabled={a.busy || disabled} onPress={() => void a.run(fn)} />;
  return <View style={styles.group}>
    {a.busy ? <ActivityIndicator /> : null}
    {a.error ? <AppText accessibilityRole="alert">{a.error}</AppText> : null}
    {analyses.isError ? <QueryError retry={() => void analyses.refetch()} /> : null}
    {action(c.ats, async () => {
      const result = await cv.analyze(id);
      if (a.active()) client.setQueryData([...base, 'analyses'], { analyses: [result] as Analysis[] });
    }, analyses.isFetching)}
    {analysis ? [...analysis.diagnostics, ...analysis.findings.map(f => f.explanation), ...analysis.recommendations, ...analysis.ats_limitations].map((line, i) => <AppText key={i} variant="bodySmall">{line}</AppText>) : null}
    {field(c.role, role, setRole, 120)}
    {field(c.terms, termsText, s => { setTerms(s); setMatch(null); }, 3240)}
    {invalidTerms ? <AppText accessibilityRole="alert">{c.termsLimit}</AppText> : null}
    {field(c.jd, jd, s => { setJd(s); setMatch(null); }, 8000, true)}
    {action(c.match, async () => setMatch(await cv.match(id, jd, terms)), !jd.trim() || !terms.length || invalidTerms)}
    {match ? <><AppText>{c.matched}: {match.matched_terms.join(', ') || '—'}</AppText><AppText>{c.missing}: {match.missing_terms.join(', ') || '—'}</AppText><AppText variant="caption">{match.limitations.join('\n')}</AppText></> : null}
    <PrimaryButton label={c.tailor} disabled={a.busy || versions.isFetching || role.trim().length < 2 || invalidTerms} onPress={() => void a.run(async () => {
      const result = await cv.tailor(id, role, terms);
      if (!a.active()) return;
      setDetail(result);
      if (!versions.data) { await versions.refetch(); return; }
      client.setQueryData([...base, 'versions'], { versions: [result, ...versions.data.versions] as Version[] });
    })} />
    <AppText weight="700">{c.versions}</AppText>
    {versions.isPending ? <ActivityIndicator /> : versions.isError ? <QueryError retry={() => void versions.refetch()} /> : !versions.data.versions.length ? <AppText>{c.noVersions}</AppText> : null}
    {versions.data?.versions.map(v => <View key={v.version_id}>{action(`v${v.version_number} · ${v.target_role}`, async () => setDetail(await cv.version(id, v.version_id)))}</View>)}
    {detail ? <View style={styles.group}>
      <AppText weight="700">v{detail.version_number} · {detail.target_role}</AppText>{detail.target_role.startsWith('Cover letter: ') ? <AppText selectable>{detail.rendered_text}</AppText> : <ProfileCvExport key={detail.version_id} profile={profile} version={detail} />}<AppText variant="caption">{detail.limitations.join('\n')}</AppText>
      {(detail.target_role.startsWith('Cover letter: ') ? ['pdf','docx'] as const : ['docx'] as const).map(format => <View key={format}>{action(`${c.file} ${format.toUpperCase()}`, async () => {
        const path = await cv.export(id, detail.version_id, format);
        if (a.active()) await savePrivateFile({ path, format }, c.unavailable, a.active);
      })}</View>)}
    </View> : null}
    <AppText weight="700">{c.review}</AppText>
    {evidence.isPending ? <ActivityIndicator /> : evidence.isError ? <QueryError retry={() => void evidence.refetch()} /> : null}
    {evidence.data && !evidence.data.proposals.length ? action(c.review, async () => {
      const result = await cv.propose(id);
      if (a.active()) { client.setQueryData([...base, 'evidence'], result); setReviewed(true); }
    }, evidence.isFetching) : null}
    {reviewed && !evidence.data?.proposals.length ? <AppText>{c.noEvidence}</AppText> : null}
    {evidence.data?.proposals.map(p => <View key={p.proposal_id} style={styles.field}>
      <AppText selectable>{p.text}</AppText><AppText variant="caption">{p.source_location} · {c[p.approval_status]}</AppText>
      {(['approved', 'rejected'] as const).map(status => <View key={status}>{action(status === 'approved' ? c.approve : c.reject, async () => {
        const result = await cv.decide(p.proposal_id, status);
        if (a.active()) client.setQueryData([...base, 'evidence'], (old?: { proposals: Evidence[] }) => ({ proposals: (old?.proposals ?? []).map(item => item.proposal_id === result.proposal_id ? result : item) }));
      }, status === p.approval_status)}</View>)}
    </View>)}
  </View>;
}
const styles = StyleSheet.create({
  group: { gap: 12 }, field: { gap: 6 }, row: { gap: 8, flexWrap: 'wrap' },
  input: { borderWidth: 1, borderColor: masariColors.border, borderRadius: masariRadii.md, padding: 10, minHeight: 46, color: masariColors.textPrimary },
});
