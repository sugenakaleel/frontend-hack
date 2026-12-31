import React from 'react';
import { PrimaryButton } from '@/components/ui';
import type { Detail } from '@/services/learningApi';
import type { Tool } from './courseStudioModel';

export type GenerateProps = { label: string; busy: boolean; submit: (resources?: readonly Tool[]) => void };
export type BatchProps = { owner: string; journey: Detail };
export function JourneyGenerate({label,busy,submit}: GenerateProps) {
  return <PrimaryButton icon="sparkles-outline" label={label} loading={busy} onPress={() => submit()} />;
}
export function rememberResources(_owner:string, _id:string, _resources:readonly Tool[]) {}
export function JourneyResources(_props:BatchProps) { return null; }
