import React from 'react';
import { Link, usePathname } from 'expo-router';
const groups = [
  { en:'Career tools', ar:'الأدوات المهنية', links:[['/(app)/roadmap','Career roadmap','خارطة المسار المهني'],['/(app)/nafis','Nafis navigator','دليل نافس'],['/(app)/applications','Applications','طلبات التقديم'],['/(app)/career-branding','CV & portfolio','السيرة ومعرض الأعمال']] },
  { en:'Learning', ar:'التعلّم', links:[['/(app)/learning-library','Learning library','مكتبة التعلّم'],['/(app)/lecture-studio','Lecture studio','استوديو المحاضرات'],['/(app)/skills-passport','Skills passport','جواز المهارات']] },
  { en:'Practice', ar:'التدريب', links:[['/(app)/guidance','Career guidance','الإرشاد المهني'],['/(app)/interviews','Interview studio','استوديو المقابلات'],['/(app)/virtual-workspace','Virtual workspace','مساحة العمل الافتراضية']] },
] as const;
export function WorkspaceRail({ar}:{ar:boolean}){
  const path=usePathname();
  return <aside className="ms-rail"><nav aria-label={ar?'أدوات الطالب':'Student tools'}>{groups.map(group=><section key={group.en}><h2>{ar?group.ar:group.en}</h2>{group.links.map(([href,en,label])=><Link key={href} href={href} asChild><a aria-current={path===href.replace('/(app)','')?'page':undefined}>{ar?label:en}</a></Link>)}</section>)}</nav><img alt="" src="/masari-horizon.svg" /></aside>;
}
