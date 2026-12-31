import type { ApiRequestOptions } from '../../types/api';

type Transport = { request<T>(path: string, options?: ApiRequestOptions): Promise<T> };
export type CvDocument = { document_id: string; original_filename: string };
export type Analysis = { findings: { explanation: string; suggested_improvement: string }[]; diagnostics: string[]; recommendations: string[]; ats_limitations: string[] };
export type Match = { matched_terms: string[]; missing_terms: string[]; limitations: string[] };
export type Decision = 'approved' | 'rejected';
export type Evidence = { proposal_id: string; text: string; source_location: string; approval_status: Decision | 'pending' };
export type Version = { version_id: string; target_role: string; version_number: number };
export type VersionDetail = Version & { rendered_text: string; evidence: { category: string; text: string }[]; limitations: string[] };
export type ExportFormat = 'pdf' | 'docx';
const root = '/api/v1/cvs';
const doc = (id: string) => `${root}/${encodeURIComponent(id)}`;
const version = (id: string, vid: string) => `${doc(id)}/versions/${encodeURIComponent(vid)}`;
export const downloadPath = (id: string, eid: string) => `${doc(id)}/exports/${encodeURIComponent(eid)}`;
export const parseTerms = (input: string) => [...new Set(input.split(/[,،\n]/).map(s => s.trim()).filter(Boolean))];

export function createCvClient(api: Transport) {
  return {
    documents: () => api.request<{ documents: CvDocument[] }>(root),
    analyses: (id: string) => api.request<{ analyses: Analysis[] }>(`${doc(id)}/analyses`),
    analyze: (id: string) => api.request<Analysis>(`${doc(id)}/analyze`, { method: 'POST' }),
    match: (id: string, description: string, terms: string[]) => api.request<Match>(`${doc(id)}/match`, { method: 'POST', body: { job_description: description.trim(), required_terms: terms } }),
    evidence: (id: string) => api.request<{ proposals: Evidence[] }>(`${doc(id)}/evidence`),
    propose: (id: string) => api.request<{ proposals: Evidence[] }>(`${doc(id)}/evidence/review`, { method: 'POST' }),
    decide: (pid: string, approval_status: Decision) => api.request<Evidence>(`${root}/evidence/${encodeURIComponent(pid)}`, { method: 'PATCH', body: { approval_status } }),
    versions: (id: string) => api.request<{ versions: Version[] }>(`${doc(id)}/versions`),
    tailor: (id: string, role: string, terms: string[]) => api.request<VersionDetail>(`${doc(id)}/versions`, { method: 'POST', body: { target_role: role.trim(), required_terms: terms } }),
    version: (id: string, vid: string) => api.request<VersionDetail>(version(id, vid)),
    export: async (id: string, vid: string, format: ExportFormat) => {
      const { export_id } = await api.request<{ export_id: string }>(`${version(id, vid)}/export/${format}`, { method: 'POST' });
      return downloadPath(id, export_id);
    },
  };
}
