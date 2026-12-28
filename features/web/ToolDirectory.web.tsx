import React, {useEffect,useRef,useState} from 'react';
import {Link,usePathname} from 'expo-router';
import {sectionNames,tools} from './screenDirectory';
export function ToolDirectory({ar,compact=false}:{ar:boolean;compact?:boolean}){
  const path=usePathname(), [filter,setFilter]=useState('');
  const panel=useRef<HTMLDetailsElement>(null);
  const close=()=>{if(panel.current)panel.current.open=false;};
  useEffect(()=>{close();setFilter('');},[path]);
  const matching=tools.filter(tool=>tool.slice(1,3).some(name=>name.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase())));
  const contents=<><label className="desk-filter"><span>{ar?'ابحث عن أداة':'Find a tool'}</span><input type="search" value={filter} placeholder={ar?'مثال: مقابلة':'e.g. interview'} onChange={e=>setFilter(e.target.value)}/></label><nav aria-label={ar?'دليل الأدوات':'Tool directory'}>{(Object.keys(sectionNames) as (keyof typeof sectionNames)[]).map(key=>{const rows=matching.filter(row=>row[3]===key);return rows.length>0&&<section key={key}><h2>{sectionNames[key][ar?1:0]}</h2>{rows.map(([slug,en,label])=><Link key={slug} href={`/(app)/${slug}`} asChild><a onClick={close} aria-current={path===`/${slug}`?'page':undefined}>{ar?label:en}</a></Link>)}</section>;})}{!matching.length&&<p role="status">{ar?'لا توجد أدوات مطابقة.':'No tools match your search.'}</p>}</nav></>;
  return compact?<details className="desk-mobile-directory" ref={panel} onKeyDown={e=>{if(e.key==='Escape'){close();panel.current?.querySelector('summary')?.focus();}}}><summary>{ar?'الأدوات':'Tools'}</summary><div>{contents}</div></details>:<aside className="ms-rail">{contents}</aside>;
}
