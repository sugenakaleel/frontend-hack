import type { ChatCitation, ChatTurn } from '../../services/courseChatApi';

export type ChatPage = { turns: ChatTurn[]; before: string | null };

export function appendTurn(pages: ChatPage[], turn: ChatTurn): ChatPage[] {
  if (pages.some(page => page.turns.some(saved => saved.id === turn.id))) return pages;
  const [latest, ...older] = pages;
  return [{ turns: [...(latest?.turns ?? []), turn], before: latest?.before ?? null }, ...older];
}

export function turnSources(turn: ChatTurn, ar: boolean): ChatCitation[] {
  if (turn.citations?.length) return turn.citations;
  return turn.source_topic ? [{ type: 'lesson', id: turn.source_topic, label: ar ? 'افتح الدرس المشار إليه' : 'Open cited lesson' }] : [];
}

export function citationRoute(jid: string, source: ChatCitation) {
  return source.type === 'lesson'
    ? { pathname: '/(app)/learning-lesson' as const, params: { jid, tid: source.id } }
    : { pathname: '/(app)/study-material' as const, params: { jid, mid: source.id, title: source.label } };
}

export function chatError(status: number | undefined, ar: boolean) {
  switch (status) {
    case 401: case 403: return ar ? 'سجّل الدخول مجددًا بالحساب الذي يملك الدورة.' : 'Sign in again with the account that owns this course.';
    case 404: return ar ? 'الدورة أو الدرس أو خدمة المحادثة غير متاحة (404). افتح الدورة مجددًا من مكتبتك. إذا استمر الخطأ، تحقّق من إصدار الخادم.' : 'Course, lesson, or chat endpoint not found (404). Reopen the course from your library. If it persists, check the backend version.';
    case 409: return ar ? 'تغيرت مواد الدورة أو لم تجهز بعد. أعد فتح الدورة ثم حاول مجددًا.' : 'The course is not ready or its sources changed. Reopen it and try again.';
    case 429: return ar ? 'طلبات كثيرة. انتظر قليلًا ثم حاول مجددًا.' : 'Too many requests. Wait a moment and try again.';
    case 502: case 503: case 504: return ar ? 'المدرّس غير متاح. حاول لاحقًا أو ابحث في المواد المحفوظة دون ذكاء اصطناعي.' : 'The tutor is unavailable. Retry later or search your saved sources without AI.';
    case 408: return ar ? 'انتهت مهلة الاتصال. أعد تحميل المحادثة قبل إعادة الإرسال.' : 'The request timed out. Reload the conversation before sending again.';
    default: return ar ? 'تحقّق من الاتصال بالخادم ثم حاول مجددًا.' : 'Check your connection to the backend and try again.';
  }
}
