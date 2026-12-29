type Pair = readonly [string, string];
type Question = {
  id: string;
  prompt: Pair;
  choices: readonly Pair[];
  correct: number;
  explain: Pair;
};
export const scenarios: readonly Question[] = [
  {
    id: 'handover',
    prompt: [
      'Your shift ends before a client request is resolved. What should you do?',
      'انتهت مناوبتك قبل حل طلب عميل. ما الخطوة المناسبة؟',
    ],
    choices: [
      ['Leave it for someone to discover', 'اترك الطلب حتى يكتشفه زميل'],
      [
        'Hand over the status, owner and next step',
        'سلّم ملخص الحالة وحدد المسؤول والخطوة التالية',
      ],
    ],
    correct: 1,
    explain: [
      'A handover helps the next person act without repeating the investigation.',
      'يساعد التسليم الواضح زميلك على متابعة العمل دون تكرار البحث.',
    ],
  },
  {
    id: 'deadline',
    prompt: [
      'Two colleagues need your help before the same deadline. What comes first?',
      'يحتاج زميلان إلى مساعدتك قبل الموعد نفسه. ماذا تفعل أولاً؟',
    ],
    choices: [
      [
        'Clarify the impact and agree on priorities',
        'وضّح أثر التأخير واتفق على الأولويات',
      ],
      ['Promise both immediate completion', 'عِد كليهما بإنجاز العمل فوراً'],
    ],
    correct: 0,
    explain: [
      'Agreeing on priorities surfaces trade-offs early and lets others plan around them.',
      'يكشف الاتفاق المبكر على الأولويات التعارضات ويساعد الفريق على التخطيط.',
    ],
  },
  {
    id: 'quality',
    prompt: [
      'You find an error in a report just before it is sent. How do you respond?',
      'اكتشفت خطأ في تقرير قبل إرساله. كيف تتصرف؟',
    ],
    choices: [
      [
        'Send it unchanged to stay on schedule',
        'أرسله دون تعديل للالتزام بالموعد',
      ],
      [
        'Flag the error and coordinate a correction',
        'نبّه الفريق إلى الخطأ ونسّق تصحيحه',
      ],
    ],
    correct: 1,
    explain: [
      'Explain what is affected and verify the correction with the report owner.',
      'وضّح الجزء المتأثر وتحقق من التصحيح مع مسؤول التقرير.',
    ],
  },
];
export const questions: readonly Question[] = [
  {
    id: 'portfolio',
    prompt: [
      'Which portfolio entry shows evidence of a skill?',
      'أي عنصر في معرض الأعمال يقدم دليلاً على مهارة؟',
    ],
    choices: [
      [
        'A project with your contribution and outcome',
        'مشروع يوضح مساهمتك والنتيجة',
      ],
      ['A list of adjectives', 'قائمة بالصفات الشخصية'],
    ],
    correct: 0,
    explain: [
      'Work samples make your contribution visible.',
      'توضح نماذج العمل مساهمتك الفعلية.',
    ],
  },
  {
    id: 'interview',
    prompt: [
      'An interviewer asks about teamwork. Which answer is more useful?',
      'يسألك المحاور عن العمل الجماعي. أي إجابة أكثر فائدة؟',
    ],
    choices: [
      ['Everyone likes working with me', 'الجميع يحب العمل معي'],
      [
        'A specific situation, your action and the result',
        'موقف محدد وإجراء اتخذته ونتيجته',
      ],
    ],
    correct: 1,
    explain: [
      'A concrete example helps the interviewer understand how you work.',
      'يساعد المثال المحدد المحاور على فهم أسلوبك في العمل.',
    ],
  },
  {
    id: 'listing',
    prompt: [
      'Where should you confirm an application deadline?',
      'أين تتحقق من موعد إغلاق التقديم؟',
    ],
    choices: [
      ['The current official listing', 'الإعلان الرسمي الحالي'],
      ['An undated screenshot', 'لقطة شاشة غير مؤرخة'],
    ],
    correct: 0,
    explain: [
      'An official listing is the best place to check for changes before applying.',
      'الإعلان الرسمي هو أفضل مكان للتحقق من التغييرات قبل التقديم.',
    ],
  },
];
export type ActivityState = {
  lab: Record<string, number>;
  quiz: number[];
  best: number | null;
  tasks: { id: string; title: string; done: boolean }[];
};
export type Action =
  | { type: 'lab'; id: string; answer: number }
  | { type: 'quiz'; index: number; answer: number }
  | { type: 'replay' }
  | { type: 'add'; id: string; title: string }
  | { type: 'toggle' | 'delete'; id: string };
export const initialActivities = (): ActivityState => ({
  lab: {},
  quiz: [],
  best: null,
  tasks: [],
});
export const quizScore = (answers: number[]) =>
  questions.reduce(
    (score, q, i) => score + Number(q.correct === answers[i]),
    0,
  );
export function updateActivity(s: ActivityState, a: Action): ActivityState {
  if (a.type === 'lab') {
    const q = scenarios.find((q) => q.id === a.id);
    return q?.choices[a.answer]
      ? { ...s, lab: { ...s.lab, [a.id]: a.answer } }
      : s;
  }
  if (a.type === 'quiz') {
    if (a.index !== s.quiz.length || !questions[a.index]?.choices[a.answer])
      return s;
    const quiz = [...s.quiz, a.answer];
    return {
      ...s,
      quiz,
      best:
        quiz.length === questions.length
          ? Math.max(s.best ?? 0, quizScore(quiz))
          : s.best,
    };
  }
  if (a.type === 'replay')
    return s.quiz.length === questions.length ? { ...s, quiz: [] } : s;
  if (a.type === 'add') {
    const title = a.title.trim();
    return title && !s.tasks.some((t) => t.id === a.id)
      ? { ...s, tasks: [...s.tasks, { id: a.id, title, done: false }] }
      : s;
  }
  return {
    ...s,
    tasks:
      a.type === 'delete'
        ? s.tasks.filter((t) => t.id !== a.id)
        : s.tasks.map((t) => (t.id === a.id ? { ...t, done: !t.done } : t)),
  };
}
export const earnedBadges = (s: ActivityState) => [
  scenarios.every((q) => s.lab[q.id] !== undefined),
  s.best !== null,
  s.best === questions.length,
];
export function activityRepository(storage: {
  getItem(k: string): Promise<string | null>;
  setItem(k: string, v: string): Promise<void>;
}) {
  const pending = new Map<string, Promise<unknown>>();
  async function load(owner: string): Promise<ActivityState> {
    if (!owner) throw new Error('Missing account');
    const value = await storage.getItem(
      'masari.practice.v1.' + encodeURIComponent(owner),
    );
    return value ? JSON.parse(value) : initialActivities();
  }
  return {
    load,
    save(owner: string, action: Action) {
      const write = (pending.get(owner) ?? Promise.resolve())
        .catch(() => {})
        .then(async () => {
          const s = updateActivity(await load(owner), action);
          await storage.setItem(
            'masari.practice.v1.' + encodeURIComponent(owner),
            JSON.stringify(s),
          );
          return s;
        });
      pending.set(owner, write);
      const cleanup = () => {
        if (pending.get(owner) === write) pending.delete(owner);
      };
      void write.then(cleanup, cleanup);
      return write;
    },
  };
}
