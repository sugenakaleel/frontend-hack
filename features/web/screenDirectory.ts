export const sectionNames = {
  career: ['Career desk', 'المسار المهني'], learning: ['Learning centre', 'مركز التعلّم'],
  practice: ['Practice studio', 'استوديو التدريب'], account: ['My workspace', 'مساحتي'],
} as const;
type Section = keyof typeof sectionNames;
type Layout = 'directory' | 'planner' | 'reader' | 'studio' | 'account';
export const tools = [
  ['roadmap','Career roadmap','خارطة المسار المهني','career','planner'],
  ['nafis','Nafis navigator','دليل نافس','career','directory'],
  ['applications','Applications','طلبات التقديم','career','directory'],
  ['career-branding','Create CV & portfolio','إنشاء سيرة ذاتية ومعرض أعمال','career','studio'],
  ['guidance','Career advisor','المستشار المهني','career','studio'],
  ['learning-journey','Weekly journey','الرحلة الأسبوعية','learning','planner'],
  ['learning-path','Learning paths','مسارات التعلّم','learning','planner'],
  ['learning-library','Resource library','مكتبة الموارد','learning','directory'],
  ['lecture-studio','Lecture studio','استوديو المحاضرات','learning','studio'],
  ['skill-retention','Scheduled reviews','المراجعات المجدولة','learning','planner'],
  ['free-lesson','Free lesson','درس مجاني','learning','reader'],
  ['interviews','Interview studio','استوديو المقابلات','practice','studio'],
  ['communication','Communication','التواصل','practice','studio'],
  ['career-play','Career Play','ألعاب المهن','practice','reader'],
  ['workplace-lab','Workplace lab','مختبر بيئة العمل','practice','reader'],
  ['virtual-workspace','Task board','لوحة المهام','practice','planner'],
  ['skills-passport','Skills passport','جواز المهارات','account','directory'],
  ['progress','My progress','تقدّمي','account','directory'],
  ['rewards','Rewards','المكافآت','account','directory'],
  ['settings','Settings','الإعدادات','account','account'],
] as const satisfies readonly (readonly [string,string,string,Section,Layout])[];
export function screenLayout(path: string, tab: string): Layout {
  const key = path.split('/').filter(Boolean).pop() ?? '';
  if (!key) return tab==='profile'?'account':tab==='learning'?'planner':'directory';
  if (['setup','manual','photo','profile','login','language'].includes(key)) return 'account';
  if (['learning-lesson','study-material','sample-lesson'].includes(key)) return 'reader';
  if (key==='assistant') return 'studio';
  return tools.find(([slug])=>slug===key)?.[4] ?? 'directory';
}
