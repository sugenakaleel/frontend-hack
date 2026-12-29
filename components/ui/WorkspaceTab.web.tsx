import React from 'react';
import type { BottomNavDestination } from './BottomNavigation';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { HomeDesk } from '@/features/web/HomeDesk.web';
import { ExploreDesk } from '@/features/web/ExploreDesk.web';

export function WorkspaceTab({ tab, children }: { readonly tab: BottomNavDestination; readonly children: React.ReactNode }) {
  const visible = useStudentWorkspaceStore(state => state.activeTab === tab);
  const [visited, setVisited] = React.useState(visible);
  if (visible && !visited) setVisited(true);
  return <div className={'atlas-pane atlas-pane-' + tab} hidden={!visible}>
    {visible || visited ? tab === 'home' ? <HomeDesk /> : tab === 'explore' ? <ExploreDesk /> : children : null}
  </div>;
}
