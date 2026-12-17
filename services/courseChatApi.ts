import { apiClient } from '@/services/apiClient';

export type ChatTurn = {
  id: string;
  question: string;
  answer: string;
  source_topic: string | null;
};

const path = (jid: string) => `/api/v1/study-journeys/${encodeURIComponent(jid)}/chat`;

export const courseChatApi = {
  history: (jid: string, topicId?: string, before?: string) =>
    apiClient.request<{ turns: ChatTurn[]; before: string | null }>(path(jid), {
      query: { topic_id: topicId, before },
    }),
  send: (jid: string, question: string, topicId?: string) =>
    apiClient.request<ChatTurn>(path(jid), {
      method: 'POST', query: { topic_id: topicId }, body: { question }, timeoutMs: 250000,
    }),
};
