import React, { useState } from 'react';
import { Link, useLocalSearchParams, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { sectionNames, tools } from './screenDirectory';

const destinations = [
  ['home', 'Overview', 'نظرة عامة', 'grid-outline'],
  ['explore', 'Discover opportunities', 'اكتشف الفرص', 'compass-outline'],
  ['learning', 'My learning', 'تعلّمي', 'book-outline'],
  ['profile', 'My profile', 'ملفي الشخصي', 'person-outline'],
] as const;

export function AtlasMenu({ ar, onNavigate }: { ar: boolean; onNavigate: () => void }) {
  const path = usePathname();
  const params = useLocalSearchParams<{ tab?: string }>();
  const activeTab = useStudentWorkspaceStore(s => s.activeTab);
  const [filter, setFilter] = useState('');
  const active = path === '/' ? params.tab ?? activeTab : path === '/profile' ? 'profile' : null;
  const matching = tools.filter(tool => tool.slice(1, 3).some(label => label.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase())));
  return <>
    <nav className="atlas-primary-nav" aria-label={ar ? 'التنقل الرئيسي' : 'Main navigation'}>
      {destinations.map(([tab, en, label, icon]) => <Link key={tab} href={{ pathname: '/(app)', params: { tab } }} asChild><a aria-current={active === tab ? 'page' : undefined} onClick={onNavigate}><Ionicons name={icon} size={20} aria-hidden color="currentColor" />{ar ? label : en}</a></Link>)}
    </nav>
    <label className="atlas-tool-search"><Ionicons name="search-outline" size={18} aria-hidden color="currentColor" /><input type="search" aria-label={ar ? 'ابحث عن أداة' : 'Find a tool'} placeholder={ar ? 'ابحث عن أداة' : 'Find a tool'} value={filter} onChange={event => setFilter(event.target.value)} /></label>
    <nav className="atlas-tools" aria-label={ar ? 'أدوات المساحة' : 'Workspace tools'}>
      {(Object.keys(sectionNames) as (keyof typeof sectionNames)[]).map(section => {
        const rows = matching.filter(row => row[3] === section);
        return rows.length > 0 && <section key={section}><h2>{sectionNames[section][ar ? 1 : 0]}</h2>{rows.map(([slug, en, label]) => <Link key={slug} href={`/(app)/${slug}`} asChild><a aria-current={path === `/${slug}` ? 'page' : undefined} onClick={onNavigate}>{ar ? label : en}</a></Link>)}</section>;
      })}
      {!matching.length && <p role="status">{ar ? 'لا توجد أدوات مطابقة.' : 'No matching tools.'}</p>}
    </nav>
    <div className="atlas-advisor"><Ionicons name="chatbubbles-outline" size={24} aria-hidden color="currentColor" /><strong>{ar ? 'لنخطّط لخطوتك القادمة' : 'Find your next step'}</strong><p>{ar ? 'ناقش أفكارك مع مستشارك المهني.' : 'Talk through your ideas with your career advisor.'}</p><Link href="/(app)/guidance" asChild><a onClick={onNavigate}>{ar ? 'افتح المستشار' : 'Open career advisor'}</a></Link></div>
  </>;
}
