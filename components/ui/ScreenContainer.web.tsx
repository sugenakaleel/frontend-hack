import React from 'react';
import { StyleSheet } from 'react-native';
import type { ScreenContainerProps } from './ScreenContainer';
export type { ScreenContainerProps } from './ScreenContainer';
export function ScreenContainer({children,scrollable=false,backgroundColor,contentStyle}:ScreenContainerProps){
  return <div className={'ms-view '+(scrollable?'ms-view-scroll':'')} style={{backgroundColor}}><div className="ms-view-inner" style={StyleSheet.flatten(contentStyle) as React.CSSProperties}>{children}</div></div>;
}
