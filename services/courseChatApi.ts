import { apiClient } from '@/services/apiClient';

export type ChatCitation = { type: 'lesson' | 'material'; id: string; label: string; kind?: string };
export type ChatTurn = {
  id: string;
  question: string;
  answer: string;
  source_topic: string | null;
  citations?: ChatCitation[];
};

const path = (jid: string) => `/api/v1/study-journeys/${encodeURIComponent(jid)}/chat`;

export const courseChatApi = {
  saveNote: (jid: string, turnId: string, topicId?: string) =>
    apiClient.request<{ id: string }>(`${path(jid)}/${encodeURIComponent(turnId)}/note`, { method: 'POST', query: { topic_id: topicId } }),
  history: (jid: string, topicId?: string, before?: string) =>
    apiClient.request<{ turns: ChatTurn[]; before: string | null }>(path(jid), {
      query: { topic_id: topicId, before },
    }),
  send: (jid: string, question: string, topicId?: string, mode: 'auto' | 'tutor' | 'lookup' = 'auto') =>
    apiClient.request<ChatTurn>(path(jid), {
      method: 'POST', query: { topic_id: topicId }, body: { question, mode }, timeoutMs: 250000,
    }),
};
