import React from 'react';
import { Stack } from 'expo-router';
import { AppProviders } from '@/components/common';
import { AuthInitErrorScreen, useAuth } from '@/features';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { SiteFrame } from '@/features/web/SiteFrame.web';

function BrowserRoutes() {
  const { status, retryInitialization, resetToSignIn } = useAuth();
  const hydrated = usePreferencesStore(s => s.hydrated);
  return <SiteFrame>{status === 'initializing' || !hydrated ? <div className="ms-loading" role="status">Masari · مساري</div> : status === 'init_error' ? <AuthInitErrorScreen onRetry={()=>void retryInitialization()} onResetToSignIn={()=>void resetToSignIn()} /> : <Stack screenOptions={{headerShown:false,animation:'none'}} />}</SiteFrame>;
}
export default function BrowserLayout() { return <AppProviders><BrowserRoutes /></AppProviders>; }
