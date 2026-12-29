import React, { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppLocale } from '@/hooks/useAppLocale';

export function WorkspaceTour({ owner, replay = false, onClose }: { owner: string; replay?: boolean; onClose?: () => void }) {
  const { isRTL: ar } = useAppLocale();
  const [visible, setVisible] = useState(replay);
  const dialog = useRef<HTMLDialogElement>(null);
  const key = `masari.web-workspace-tour.v1.${encodeURIComponent(owner)}`;
  useEffect(() => {
    let current = true;
    if (!replay) void AsyncStorage.getItem(key).then(value => { if (current) setVisible(value !== 'seen'); }).catch(() => {});
    return () => { current = false; };
  }, [key, replay]);
  useEffect(() => {
    if (!visible) return;
    const element = dialog.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element?.showModal();
    return () => { element?.close(); previous?.focus(); };
  }, [visible]);
  const close = () => { setVisible(false); void AsyncStorage.setItem(key, 'seen').catch(() => {}); onClose?.(); };
  const steps = ar ? [
    ['مساحة واحدة لمسارك', 'استخدم التنقل الجانبي للانتقال بين النظرة العامة والفرص والتعلّم والملف الشخصي. على الشاشات الصغيرة، افتح زر التنقل.'],
    ['أدواتك في مكان واحد', 'ابحث عن أداة في القائمة للوصول إلى خارطة المسار أو المقابلات أو السيرة الذاتية.'],
    ['تقدّم وفق خطتك', 'أنشئ خطة تعلّم، واحفظ الفرص، وعُد لمتابعة التقدّم في أي وقت.'],
  ] : [
    ['One place for your career', 'Use the sidebar to move between your overview, opportunities, learning and profile. On smaller screens, open Navigation.'],
    ['Your tools, easy to find', 'Search the sidebar for your roadmap, interview studio, CV tools and more.'],
    ['Move at your own pace', 'Create a learning plan, save opportunities, and come back to pick up where you left off.'],
  ];
  return visible ? <dialog ref={dialog} className="atlas-tour" dir={ar ? 'rtl' : 'ltr'} aria-labelledby="atlas-tour-title" onCancel={event => { event.preventDefault(); close(); }}><h2 id="atlas-tour-title">{ar ? 'مرحباً بك في مساحتك الجديدة' : 'Welcome to your workspace'}</h2><ol>{steps.map(([title, body]) => <li key={title}><h3>{title}</h3><p>{body}</p></li>)}</ol><button type="button" className="desk-action solid" onClick={close}>{ar ? 'ابدأ الاستكشاف' : 'Start exploring'}</button></dialog> : null;
}
