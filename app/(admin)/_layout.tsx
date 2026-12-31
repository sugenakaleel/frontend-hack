import { Stack } from 'expo-router';
import React from 'react';

export default function AdminGroupLayout(): React.JSX.Element {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="admin" />
    </Stack>
  );
}
