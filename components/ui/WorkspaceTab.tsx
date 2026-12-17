import React from 'react';
import { StyleSheet, View } from 'react-native';

import type { BottomNavDestination } from '@/components/ui/BottomNavigation';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';

export function WorkspaceTab({ tab, children }: { readonly tab: BottomNavDestination; readonly children: React.ReactNode }): React.JSX.Element {
  const visible = useStudentWorkspaceStore((state) => state.activeTab === tab);
  const [visited, setVisited] = React.useState(visible);
  if (visible && !visited) setVisited(true);
  return (
    <View collapsable={false} style={[styles.pane, visible ? styles.visible : styles.hidden]} accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'} pointerEvents={visible ? 'auto' : 'none'}>
      {visible || visited ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pane: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  visible: { opacity: 1, zIndex: 1 },
  hidden: { opacity: 0, zIndex: 0 },
});
