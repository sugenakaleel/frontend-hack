import { Stack } from 'expo-router';
import React from 'react';

export default function ParentGroupLayout(): React.JSX.Element {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="auth" />
      <Stack.Screen name="consent" />
      <Stack.Screen name="dashboard" />
    </Stack>
  );
}
