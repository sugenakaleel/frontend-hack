import { Redirect, Stack } from 'expo-router';
import React from 'react';
import { Platform } from 'react-native';
import { useAuth } from '@/features';

export default function AdminGroupLayout(): React.JSX.Element | null {
  const { status, session } = useAuth();
  if (status === 'initializing') return null;
  if (Platform.OS !== 'android' || status !== 'authenticated' || session?.isAdmin !== true) {
    return <Redirect href="/" />;
  }
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="admin" />
    </Stack>
  );
}
