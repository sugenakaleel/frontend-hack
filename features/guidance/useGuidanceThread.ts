import { useCallback, useEffect, useRef, useState } from 'react';

import { apiClient } from '@/services/apiClient';
import type { AppLanguage } from '@/types/i18n';

type Summary = { id: string; title: string };
type Message = { id: string; role: 'user' | 'assistant'; content: string; mode: 'voice' | 'text' };
type Thread = Summary & { messages: Message[] };
const base = '/api/v1/guidance/threads';
const path = (id: string) => `${base}/${encodeURIComponent(id)}`;

export function useGuidanceThread(language: AppLanguage, voiceEntry: boolean) {
  const [thread, setThread] = useState<Thread | null>(null);
  const [panel, setPanel] = useState<'chat' | 'history' | 'voice'>('chat');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingText, setPendingText] = useState('');
  const request = useRef<AbortController | null>(null);
  const run = useCallback(async (work: (signal: AbortSignal) => Promise<void>) => {
    if (request.current) return;
    const ctrl = new AbortController(); request.current = ctrl;
    setBusy(true); setError('');
    try { await work(ctrl.signal); }
    catch (e) { if (!ctrl.signal.aborted) setError(e instanceof Error ? e.message : 'Connection failed'); }
    finally { if (request.current === ctrl) { request.current = null; setBusy(false); } }
  }, []);
  const create = async (signal: AbortSignal): Promise<Thread> => ({
    ...await apiClient.request<Summary>(base, { method: 'POST', signal }), messages: [],
  });
  const initialize = useCallback(() => run(async signal => {
    const { threads } = await apiClient.request<{ threads: Summary[] }>(base, { signal });
    const latest = threads[0];
    const next = latest ? await apiClient.request<Thread>(path(latest.id), { signal }) : await create(signal);
    if (!signal.aborted) { setThread(next); setPanel(voiceEntry ? 'voice' : 'chat'); }
  }), [run, voiceEntry]);
  useEffect(() => {
    let mounted = true;
    void Promise.resolve().then(() => { if (mounted) void initialize(); });
    return () => { mounted = false; request.current?.abort(); request.current = null; };
  }, [initialize]);
  const open = (id: string) => run(async signal => {
    const next = await apiClient.request<Thread>(path(id), { signal });
    if (!signal.aborted) { setThread(next); setPanel('chat'); setPendingText(''); }
  });
  const showHistory = () => { setError(''); setPanel('history'); };
  const deleted = (id: string) => { if (thread?.id === id) { setThread(null); setPendingText(''); } };
  const newChat = () => run(async signal => {
    const next = await create(signal);
    if (!signal.aborted) { setThread(next); setPendingText(''); setPanel('chat'); }
  });
  const send = (content: string) => run(async signal => {
    if (!thread || !content.trim()) return;
    setPendingText(content);
    const next = await apiClient.request<Thread>(`${path(thread.id)}/messages`, {
      method: 'POST', signal, timeoutMs: 100_000, body: { content, language },
    });
    if (!signal.aborted) { setThread(next); setPendingText(''); }
  });
  return { thread, deleted, panel, setPanel, busy, error, pendingText, initialize, open, showHistory, newChat, send };
}
