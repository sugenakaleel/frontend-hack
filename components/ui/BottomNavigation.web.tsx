import React from 'react';
import { createPortal } from 'react-dom';
import { useIsFocused } from 'expo-router';
import type { BottomNavigationProps } from './BottomNavigation';
export type { BottomNavigationProps, BottomNavDestination } from './BottomNavigation';
export function BottomNavigation({activeTab, labels, onSelect, action}: BottomNavigationProps) {
  const focused = useIsFocused(), host = document.getElementById('ms-workspace-nav');
  if (!focused || !host) return null;
  return createPortal(<nav className="ms-tabs" aria-label={document.documentElement.lang==='ar'?'أقسام مساحة الطالب':'Workspace sections'}>{(['home','explore','learning','profile'] as const).map(tab=><button type="button" key={tab} aria-current={activeTab===tab?'page':undefined} onClick={()=>onSelect(tab)}>{labels[tab]}</button>)}<button className="ms-create" type="button" onClick={action.onPress}>+ {action.label}</button></nav>,host);
}
