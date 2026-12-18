import React from 'react';

import { AuthenticatedHomeExperience } from '@/features/home/AuthenticatedHomeExperience';

import { useAuth } from '@/features';

export default function AuthenticatedMasariHomeScreen(): React.JSX.Element {
  const { session } = useAuth();
  return <AuthenticatedHomeExperience key={session?.uid} />;
}