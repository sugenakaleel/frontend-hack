import { Ionicons } from '@expo/vector-icons';
import * as FS from 'expo-file-system/legacy';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, PrimaryButton, SecondaryButton } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { apiClient } from '@/services/apiClient';
import { masariColors as colors } from '@/styles/tokens';
import type { MasariStudentProfile } from '@/types/onboarding';
import { cvPdfRequest, profileCv, type CvTemplate } from './profileCv';
import { savePrivateFile } from './privateFiles';
import { useBrandingAction } from './useBrandingAction';

const templates = ['classic', 'modern', 'portrait'] as const;
const copy = {
  en: { title: 'Create your PDF CV', intro: 'Choose a layout, then review the details from your saved profile.', classic: 'Classic', modern: 'Modern', portrait: 'Portrait', classicHint: 'Centered name, serif type and ruled sections.', modernHint: 'A teal header with a clean, single-column layout.', portraitHint: 'A modern header with space for your photo.', preview: 'Your CV preview', add: 'Choose a photo', replace: 'Replace photo', remove: 'Remove photo', photo: 'Optional. Your photo is sent to Masari only when you export this CV. It does not change your profile photo.', need: 'Add your name and at least one CV section in Edit profile to download.', download: 'Download PDF', share: 'Save or share PDF', fail: 'Could not create your PDF. Please try again.', invalid: 'Could not use this image. Try a different photo.', private: 'Only the details shown in the preview are included.' },
  ar: { title: 'أنشئ سيرتك الذاتية بصيغة PDF', intro: 'اختر التصميم ثم راجع البيانات من ملفك الشخصي المحفوظ.', classic: 'كلاسيكي', modern: 'عصري', portrait: 'مع صورة', classicHint: 'اسم في الوسط وعناوين تفصلها خطوط رفيعة.', modernHint: 'ترويسة بلون أخضر مزرق وتنسيق واضح بعمود واحد.', portraitHint: 'ترويسة عصرية مع مساحة لصورتك.', preview: 'معاينة سيرتك الذاتية', add: 'اختيار صورة', replace: 'استبدال الصورة', remove: 'إزالة الصورة', photo: 'الصورة اختيارية. لا تُرسل إلى مساري إلا عند تصدير هذه السيرة ولا تتغير صورة ملفك الشخصي.', need: 'أضف اسمك وقسمًا واحدًا على الأقل في تعديل الملف الشخصي لتنزيل السيرة.', download: 'تنزيل ملف PDF', share: 'حفظ ملف PDF أو مشاركته', fail: 'تعذّر إنشاء ملف PDF. يُرجى المحاولة مجددًا.', invalid: 'تعذّر استخدام هذه الصورة. جرّب صورة أخرى.', private: 'لن تُضاف إلا التفاصيل الظاهرة في المعاينة.' },
};

function Thumbnail({ layout }: { layout: CvTemplate }) {
  const classic = layout === 'classic';
  return <View accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden style={styles.mini}>
    <View style={[styles.miniHead, { backgroundColor: classic ? '#fff' : colors.primaryDeep, justifyContent: classic ? 'center' : 'space-between' }]}>
      <View style={{ gap: 3 }}><View style={{ width: 25, height: 4, backgroundColor: classic ? colors.textPrimary : '#fff' }} /><View style={{ width: 18, height: 2, backgroundColor: colors.borderStrong }} /></View>
      {layout === 'portrait' && <Ionicons name="person-circle" size={18} color="#fff" />}
    </View>
    {[0, 1, 2].map(n => <View key={n} style={styles.miniSection}><View style={{ width: '48%', height: 2, backgroundColor: classic ? colors.textPrimary : colors.primary }} /><View style={styles.line} /><View style={[styles.line, { width: '72%' }]} /></View>)}
  </View>;
}

export function ProfileCvExport({ profile }: { profile: MasariStudentProfile | null }) {
  const { t } = useTranslation('common');
  const { language, textAlignStart, rowDirection } = useAppLocale(), c = copy[language];
  const [layout, setLayout] = useState<CvTemplate>('classic'), [photo, setPhoto] = useState<string | null>(null);
  const a = useBrandingAction(c.fail);
  const cv = profile ? profileCv(profile, t) : null;
  const ready = !!cv?.name && !!cv.sections.length;
  async function choosePhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (result.canceled || !result.assets[0] || !a.active()) return;
    const asset = result.assets[0];
    try {
      const ctx = ImageManipulator.manipulate(asset.uri);
      const size = Math.min(asset.width, asset.height);
      if (size > 0) ctx.crop({ originX: Math.floor((asset.width - size) / 2), originY: Math.floor((asset.height - size) / 2), width: size, height: size });
      ctx.resize({ width: 320, height: 320 });
      const image = await ctx.renderAsync();
      const saved = await image.saveAsync({ compress: 0.82, base64: true, format: SaveFormat.JPEG });
      try {
        if (!saved.base64) throw new Error();
        if (a.active()) setPhoto(saved.base64.replace(/^data:image\/jpeg;base64,/i, ''));
      } finally {
        if (Platform.OS === 'web' && saved.uri.startsWith('blob:')) URL.revokeObjectURL(saved.uri);
        else if (Platform.OS !== 'web' && saved.uri !== asset.uri) await FS.deleteAsync(saved.uri, { idempotent: true }).catch(() => undefined);
        image.release(); ctx.release();
      }
    } catch { throw new Error(c.invalid); }
  }
  const classic = layout === 'classic';
  return <View style={styles.group}>
    <AppText variant="title" weight="700">{c.title}</AppText><AppText muted>{c.intro}</AppText>
    <View style={[styles.choices, { flexDirection: rowDirection }]}>{templates.map(key => <Pressable key={key} disabled={a.busy} accessibilityRole="radio" accessibilityLabel={c[key]} accessibilityState={{ checked: layout === key, disabled: a.busy }}
      onPress={() => { setLayout(key); if (key !== 'portrait') setPhoto(null); }} style={[styles.choice, layout === key && styles.selected]}>
      <Thumbnail layout={key} /><AppText weight="700">{layout === key ? '✓ ' : ''}{c[key]}</AppText>
    </Pressable>)}</View>
    <AppText variant="bodySmall">{c[`${layout}Hint`]}</AppText>
    {layout === 'portrait' && <><AppText variant="caption" muted>{c.photo}</AppText><SecondaryButton disabled={a.busy} label={photo ? c.replace : c.add} icon="image-outline" onPress={() => void a.run(choosePhoto)} />
      {photo && <SecondaryButton compact label={c.remove} disabled={a.busy} onPress={() => setPhoto(null)} />}</>}
    <AppText weight="700">{c.preview}</AppText>
    {cv && <View style={styles.paper}>
      <View style={[styles.header, { backgroundColor: classic ? '#fff' : colors.primaryDeep }]}>
        <View style={{ flex: 1, gap: 4 }}><AppText variant="subtitle" weight="700" style={{ color: classic ? colors.textPrimary : '#fff', textAlign: classic ? 'center' : textAlignStart }}>{cv.name}</AppText>
          <AppText variant="caption" style={{ color: classic ? colors.textSecondary : '#fff', textAlign: classic ? 'center' : textAlignStart }}>{cv.contact.join('  ·  ')}</AppText></View>
        {layout === 'portrait' && photo && <Image accessibilityLabel={c.portrait} style={styles.face} source={{ uri: `data:image/jpeg;base64,${photo}` }} />}
      </View>
      {cv.sections.map(s => <View key={s.heading} style={styles.section}><AppText weight="700" style={[styles.sectionTitle, { color: classic ? colors.textPrimary : colors.primary, textAlign: textAlignStart }]}>{classic ? s.heading.toUpperCase() : s.heading}</AppText>
        {s.lines.map((line, i) => <AppText key={i} variant="bodySmall" style={{ textAlign: textAlignStart }}>{line}</AppText>)}
      </View>)}
    </View>}
    <AppText variant="caption" muted>{ready ? c.private : c.need}</AppText>
    <PrimaryButton icon="download-outline" loading={a.busy} disabled={!ready || a.busy} label={Platform.OS === 'web' ? c.download : c.share} onPress={() => void a.run(async () => {
      if (!cv || !ready) return;
      try {
        const result = await apiClient.request<{ pdf_base64: string }>('/api/v1/profile/cv-pdf', { method: 'POST', appLanguage: language, body: cvPdfRequest(cv, layout, language, photo), timeoutMs: 60_000 });
        if (!result.pdf_base64?.startsWith('JVBER')) throw new Error();
        if (a.active()) await savePrivateFile({ format: 'pdf', base64: result.pdf_base64 }, c.fail, a.active);
      } catch { throw new Error(c.fail); }
    })} />
    {!!a.error && <AppText accessibilityRole="alert">{a.error}</AppText>}
  </View>;
}
const styles = StyleSheet.create({
  group: { gap: 10 }, choices: { flexWrap: 'wrap', gap: 8 }, choice: { flexGrow: 1, alignItems: 'center', gap: 6, padding: 8, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 10 },
  selected: { borderColor: colors.primary, backgroundColor: colors.softSage }, mini: { width: 65, height: 82, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  miniHead: { height: 20, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 }, miniSection: { marginHorizontal: 5, marginTop: 4, gap: 2 }, line: { height: 2, backgroundColor: colors.border },
  paper: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, paddingBottom: 12 }, header: { flexDirection: 'row', padding: 16, alignItems: 'center', gap: 10 }, face: { width: 60, height: 60 },
  section: { marginHorizontal: 16, marginTop: 10, gap: 4 }, sectionTitle: { borderBottomWidth: 1, borderBottomColor: colors.borderStrong, paddingBottom: 2 },
});
