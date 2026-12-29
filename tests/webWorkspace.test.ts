import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
type WebExports = Record<'SiteFrame' | 'AtlasMenu' | 'WorkspaceTab' | 'WorkspaceHeader' | 'WorkspaceNavigation', React.ComponentType<any>>;
function loadWeb(name: string, mocks: Record<string, unknown>): WebExports {
  const source = readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
  const module = { exports: {} as Record<string, React.ComponentType<any>> };
  vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => id.endsWith('.css') ? {} : Object.hasOwn(mocks, id) ? mocks[id] : require(id) });
  return module.exports as WebExports;
}
const auth = { status: 'authenticated', session: { uid: 'student', onboardingCompleted: true, photoStepCompleted: true } };
const state = { activeTab: 'home', ownerUid: 'student', profile: null, recommendedOpportunities: [], savedIds: [], applications: [], setExploreSavedOnly() {} };
const Link = ({ children, href }: any) => React.cloneElement(children, { href: typeof href === 'string' ? href : `/?tab=${href.params?.tab}` });
function mocks(ar = false, path = '/') {
  return {
    'expo-router': { Link, usePathname: () => path, useLocalSearchParams: () => ({}) },
    '@/features': { useAuth: () => auth },
    './useDailyFeedRefresh.web': { useDailyFeedRefresh: () => null },
    '@/hooks/useAppLocale': { useAppLocale: () => ({ isRTL: ar }) },
    '@/store/usePreferencesStore': { usePreferencesStore: (select: any) => select({ appLanguage: ar ? 'ar' : 'en', setAppLanguage() {} }) },
    '@/store/useStudentWorkspaceStore': { useStudentWorkspaceStore: (select?: any) => select ? select(state) : state },
    '@expo/vector-icons': { Ionicons: () => null },
  };
}

test('web frame renders exactly one navigation owner and excludes it on public routes', () => {
  for (const ar of [false, true]) {
    const dependencies = mocks(ar);
    const { AtlasMenu } = loadWeb('features/web/AtlasMenu.web.tsx', { ...dependencies, './screenDirectory': require('../features/web/screenDirectory.ts') });
    const { SiteFrame } = loadWeb('features/web/SiteFrame.web.tsx', { ...dependencies, './AtlasMenu.web': { AtlasMenu }, './screenDirectory': require('../features/web/screenDirectory.ts') });
    const html = renderToStaticMarkup(React.createElement(SiteFrame, null, 'Page content'));
    assert.equal((html.match(/id="atlas-navigation"/g) ?? []).length, 1);
    assert.equal((html.match(/class="atlas-primary-nav"/g) ?? []).length, 1);
    assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1);
    assert.doesNotMatch(html, /ms-workspace-nav|ms-tabs|ms-rail/);
    assert.match(html, new RegExp(`dir="${ar ? 'rtl' : 'ltr'}"`));
    const { SiteFrame: PublicFrame } = loadWeb('features/web/SiteFrame.web.tsx', { ...mocks(ar, '/login'), './AtlasMenu.web': { AtlasMenu }, './screenDirectory': require('../features/web/screenDirectory.ts') });
    assert.doesNotMatch(renderToStaticMarkup(React.createElement(PublicFrame)), /id="atlas-navigation"/);
  }
});

test('web workspace tabs replace mobile home and discovery while preserving inactive isolation', () => {
  const { WorkspaceTab } = loadWeb('components/ui/WorkspaceTab.web.tsx', {
    ...mocks(), '@/features/web/HomeDesk.web': { HomeDesk: () => React.createElement('h2', null, 'Desktop overview') },
    '@/features/web/ExploreDesk.web': { ExploreDesk: () => React.createElement('h2', null, 'Desktop discovery') },
  });
  const home = renderToStaticMarkup(React.createElement(WorkspaceTab, { tab: 'home' }, 'Mobile hero'));
  assert.match(home, /Desktop overview/);
  assert.doesNotMatch(home, /Mobile hero/);
  const inactive = renderToStaticMarkup(React.createElement(WorkspaceTab, { tab: 'explore' }, 'Mobile filters'));
  assert.match(inactive, /hidden=""/);
  assert.doesNotMatch(inactive, /Desktop discovery|Mobile filters/);
});

test('web headers cannot render mobile drawer or bottom navigation controls', () => {
  const { WorkspaceHeader, WorkspaceNavigation } = loadWeb('features/home/WorkspaceNavigation.web.tsx', { ...mocks(), 'expo-router': { useRouter: () => ({ push() {} }) } });
  const html = renderToStaticMarkup(React.createElement(WorkspaceHeader, { onNotificationsPress() {}, hasUnreadNotifications: true }));
  assert.match(html, /Your career workspace/);
  assert.match(html, /Notifications/);
  assert.doesNotMatch(html, /Menu|Search|drawer/i);
  assert.equal(renderToStaticMarkup(React.createElement(WorkspaceNavigation, { onSelect() {} })), '');
});
