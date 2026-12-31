import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import { Modal, View } from 'react-native';
import {
  AppText,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';

const pages = [
  [
    'Find your next opportunity',
    'Home and Explore use your education and career interests. Save a match to revisit it or track an application.',
    'اكتشف فرصتك التالية',
    'تعتمد الفرص في الرئيسية والاستكشاف على تعليمك واهتماماتك. احفظ الفرصة للرجوع إليها أو لتتبع طلبك.',
  ],
  [
    'Build a learning plan',
    'Open Learning for suggested course plans, lessons and Lecture Studio. Choose a plan to review it before generation.',
    'ابنِ خطة تعلم',
    'افتح التعلم للاطلاع على الخطط المقترحة والدروس واستوديو المحاضرات. راجع خطتك قبل إنشائها.',
  ],
  [
    'Get help and practise',
    'Use Create to start a coaching conversation or practise an interview. Open the menu for your roadmap, CV tools and progress.',
    'اطلب التوجيه وتدرّب',
    'استخدم إنشاء لبدء محادثة إرشادية أو التدريب على مقابلة. افتح القائمة لخريطة الطريق وأدوات السيرة الذاتية والتقدم.',
  ],
  [
    'Make TawteenPro yours',
    'Update your education in Profile when it changes. Settings has your language, review reminders and this guide.',
    'خصّص مساري',
    'حدّث مرحلتك التعليمية في الملف الشخصي عند تغيرها. تجد اللغة والتذكيرات وهذا الدليل في الإعدادات.',
  ],
] as const;
export function WorkspaceTour({
  owner,
  replay = false,
  onClose,
}: {
  owner: string;
  replay?: boolean;
  onClose?: () => void;
}) {
  const { isRTL } = useAppLocale();
  const [visible, show] = useState(replay);
  const [step, next] = useState(0);
  const key = `masari.workspace-tour.v1.${encodeURIComponent(owner)}`;
  useEffect(() => {
    let current = true;
    if (!replay)
      void AsyncStorage.getItem(key)
        .then((value) => {
          if (current) show(value !== 'seen');
        })
        .catch(() => {});
    return () => {
      current = false;
    };
  }, [key, replay]);
  const close = () => {
    show(false);
    void AsyncStorage.setItem(key, 'seen').catch(() => {});
    onClose?.();
  };
  const page = pages[step]!;
  return (
    <Modal visible={visible} animationType="none" onRequestClose={close}>
      <ScreenContainer scrollable>
        <View
          accessibilityViewIsModal
          style={{
            width: '100%',
            maxWidth: 540,
            alignSelf: 'center',
            gap: 20,
            paddingVertical: 24,
          }}
        >
          <AppText variant="caption">
            {isRTL ? 'جولة TawteenPro' : 'TawteenPro guide'} · {step + 1} /{' '}
            {pages.length}
          </AppText>
          <AppText
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            variant="heading"
          >
            {page[isRTL ? 2 : 0]}
          </AppText>
          <AppText>{page[isRTL ? 3 : 1]}</AppText>
          <PrimaryButton
            label={
              step === pages.length - 1
                ? isRTL
                  ? 'تم'
                  : 'Done'
                : isRTL
                  ? 'التالي'
                  : 'Next'
            }
            onPress={() =>
              step === pages.length - 1 ? close() : next(step + 1)
            }
          />
          {step > 0 && (
            <SecondaryButton
              label={isRTL ? 'السابق' : 'Back'}
              onPress={() => next(step - 1)}
            />
          )}
          <SecondaryButton
            label={isRTL ? 'تخطي الجولة' : 'Skip guide'}
            onPress={close}
          />
        </View>
      </ScreenContainer>
    </Modal>
  );
}
