import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Switch, TextInput, View } from 'react-native';

import { AppText, PrimaryButton, SecondaryButton } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { onboardingApi } from '@/services/onboardingApi';
import { linkUploadedResume, resumeConsentAge, validateResumeFile } from '@/services/profileEditing';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { masariColors, masariRadii } from '@/styles/tokens';
import type { MasariStudentProfile, UploadedCvSummary } from '@/types/onboarding';

export function ResumeDocumentsCard({ documents, attachedIds, onProfileSaved, onBusyChange }: {
  readonly documents: readonly UploadedCvSummary[];
  readonly attachedIds: readonly string[];
  readonly onProfileSaved: (profile: MasariStudentProfile, documents: readonly UploadedCvSummary[]) => void;
  readonly onBusyChange?: (busy: boolean) => void;
}): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const [selected, setSelected] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [uploaded, setUploaded] = useState<UploadedCvSummary | null>(null);
  const [age, setAge] = useState('');
  const [consent, setConsent] = useState(false);
  const [guardian, setGuardian] = useState(false);
  const [stage, setStage] = useState<'idle' | 'picking' | 'uploading'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const lock = useRef(false);
  const row = { flexDirection: locale.rowDirection };

  async function choose(): Promise<void> {
    if (lock.current) return;
    lock.current = true;
    setStage('picking');
    onBusyChange?.(true);
    setError(null);
    setSuccess(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/octet-stream', 'application/zip', 'application/x-zip-compressed'],
        copyToCacheDirectory: true, multiple: false,
      });
      if (result.canceled || !result.assets[0]) return;
      if (!validateResumeFile(result.assets[0])) throw new Error(t('profileEditor.invalidDocument'));
      setSelected(result.assets[0]);
      setConsent(false);
      setGuardian(false);
      setUploaded(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errors.unexpected'));
    } finally {
      lock.current = false;
      setStage('idle');
      onBusyChange?.(false);
    }
  }

  async function upload(): Promise<void> {
    if (lock.current || !selected) return;
    const years = resumeConsentAge(age, consent, guardian);
    if (years === null) {
      setError(t('profileEditor.consentRequired'));
      return;
    }
    if (attachedIds.length >= 10 && !(uploaded && attachedIds.includes(uploaded.document_id))) {
      setError(t('profileEditor.documentLimit'));
      return;
    }
    lock.current = true;
    setStage('uploading');
    onBusyChange?.(true);
    setError(null);
    try {
      // Keep a successful upload on attachment failure so Retry does not upload twice.
      const document = uploaded ?? await onboardingApi.uploadSupportingCv({
        uri: selected.uri, name: selected.name,
        mimeType: selected.name.toLowerCase().endsWith('.docx') ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/pdf',
        age: years, studentConsent: consent, guardianConsent: years < 18 && guardian,
      });
      setUploaded(document);
      const next = linkUploadedResume(attachedIds, documents, document);
      const response = await onboardingApi.updateProfile({ cv_document_ids: next.cv_document_ids });
      useStudentWorkspaceStore.getState().syncProfile(response.profile, next.documents);
      onProfileSaved(response.profile, next.documents);
      setSelected(null);
      setUploaded(null);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errors.unexpected'));
    } finally {
      lock.current = false;
      setStage('idle');
      onBusyChange?.(false);
    }
  }

  return <View style={styles.card}>
    <View style={[styles.row, row]}>
      <View style={styles.icon}><Ionicons name="document-text-outline" size={24} color={masariColors.primary} /></View>
      <View style={styles.grow}><AppText variant="subtitle" weight="700" style={styles.label}>{t('profileEditor.resumesTitle')}</AppText>
        <AppText variant="caption" style={styles.hint}>{t('profileEditor.documentHelp')}</AppText></View>
    </View>
    <SecondaryButton icon="document-text-outline" disabled={stage !== 'idle' || !!selected} label={locale.isRTL ? 'إنشاء سيرة ذاتية' : 'Create CV'} onPress={() => router.push('/(app)/career-branding')} />
    {documents.filter((doc) => attachedIds.includes(doc.document_id)).map((doc) => <View key={doc.document_id} style={[styles.document, row]}>
      <Ionicons name="document-attach-outline" size={20} color={masariColors.primary} />
      <View style={styles.grow}><AppText variant="bodySmall" weight="600" style={styles.label}>{doc.original_filename}</AppText>
        <AppText variant="caption" style={styles.hint}>{Math.max(1, Math.round(doc.size_bytes / 1024))} KB</AppText></View>
      <Ionicons name="checkmark-circle" size={18} color={masariColors.primary} />
    </View>)}
    {!selected ? <PrimaryButton label={t('onboarding.uploadCvButton')} icon="cloud-upload-outline" loading={stage === 'picking'} onPress={() => { void choose(); }} /> : <View style={styles.review}>
      <AppText variant="bodySmall" weight="700" style={styles.label}>{selected.name}</AppText>
      <AppText variant="caption" style={styles.hint}>{t(uploaded ? 'profileEditor.pendingAttachment' : 'profileEditor.reviewUpload')}</AppText>
      {!uploaded && <View style={styles.review}><TextInput value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={3} editable={stage === 'idle'}
        accessibilityLabel={t('profileEditor.ageLabel')} placeholder={t('profileEditor.ageLabel')} placeholderTextColor={masariColors.textSecondary}
        style={[styles.input, { textAlign: locale.textAlignStart }]} />
      <View style={[styles.row, row]}><Switch value={consent} onValueChange={setConsent} disabled={stage !== 'idle'} accessibilityLabel={t('profileEditor.studentConsent')} />
        <AppText variant="bodySmall" style={[styles.grow, styles.label]}>{t('profileEditor.studentConsent')}</AppText></View>
      {(resumeConsentAge(age, true, true) ?? 18) < 18 ? <View style={[styles.row, row]}>
        <Switch value={guardian} onValueChange={setGuardian} disabled={stage !== 'idle'} accessibilityLabel={t('profileEditor.guardianConsent')} />
        <AppText variant="bodySmall" style={[styles.grow, styles.label]}>{t('profileEditor.guardianConsent')}</AppText></View> : null}
      </View>}
      <PrimaryButton label={t(uploaded ? 'profileEditor.retryAttachment' : 'profileEditor.confirmUpload')} icon="cloud-upload-outline" loading={stage === 'uploading'} onPress={() => { void upload(); }} />
      <SecondaryButton label={t('photo.cancelButton')} disabled={stage !== 'idle'} onPress={() => { setSelected(null); setUploaded(null); setError(null); }} />
    </View>}
    {error ? <AppText accessibilityRole="alert" accessibilityLiveRegion="polite" variant="bodySmall" style={styles.error}>{error}</AppText> : null}
    {success ? <AppText accessibilityLiveRegion="polite" variant="bodySmall" style={styles.success}>{t('profileEditor.uploadSaved')}</AppText> : null}
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: masariColors.surface, padding: 20, borderRadius: masariRadii.lg, borderWidth: 1, borderColor: masariColors.border, gap: 16 },
  row: { alignItems: 'center', gap: 12 },
  grow: { flex: 1, minWidth: 0 },
  label: { color: masariColors.textPrimary },
  hint: { color: masariColors.textSecondary },
  icon: { width: 48, height: 48, borderRadius: 14, backgroundColor: masariColors.softSage, alignItems: 'center', justifyContent: 'center' },
  document: { alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, backgroundColor: masariColors.background },
  review: { gap: 14 },
  input: { minHeight: 48, padding: 12, borderWidth: 1, borderColor: masariColors.borderStrong, borderRadius: 12, color: masariColors.textPrimary },
  error: { color: masariColors.error, backgroundColor: masariColors.errorBg, padding: 12, borderRadius: 12 },
  success: { color: masariColors.success },
});
