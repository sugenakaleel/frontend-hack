import React from 'react';
import { Link } from 'expo-router';
import { FreeLesson } from '@/features/learning/StandaloneLearning';
import { useAppLocale } from '@/hooks/useAppLocale';
export default function SampleLessonPage(){
  const { isRTL: ar } = useAppLocale();
  return <div className="ms-scroll"><div className="ms-page ms-study"><aside><p className="ms-kicker">{ar?'دفتر التعلّم':'Learning notebook'}</p><h1>{ar?'من المهارة إلى الدليل':'From skill to evidence'}</h1><img src="/masari-horizon.svg" alt=""/><p>{ar?'درس قصير وتطبيق عملي. لا تحتاج إلى حساب.':'A short read and a knowledge check. No account required.'}</p><Link href="/" asChild><a className="ms-secondary">{ar?'العودة إلى TawteenPro':'Return to TawteenPro'}</a></Link></aside><section className="ms-lesson"><FreeLesson /></section></div></div>;
}
