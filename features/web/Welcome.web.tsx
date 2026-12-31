import React from 'react';
import { Link, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import './welcome.css';

export function Welcome({ login }: { login: boolean }) {
  const { t } = useTranslation('common');
  const router = useRouter();
  const { signInWithGoogle, isSigningIn, actionError, canRetryBackendSync } = useAuth();
  const language = usePreferencesStore(s => s.appLanguage);
  const setLanguage = usePreferencesStore(s => s.setAppLanguage);
  const ar = language === 'ar';
  const c = (en: string, arabic: string) => ar ? arabic : en;
  const arrow = ar ? '←' : '→';

  async function go() {
    if (login) {
      await signInWithGoogle();
    } else {
      await setLanguage(language, { syncBackend: false });
      router.replace('/(auth)/login');
    }
  }

  const highlights = [
    {
      number: '01',
      title: c('Find a direction', 'اكتشف وجهتك'),
      description: c('Get to know careers in the UAE. Explore what the work involves and which skills you could build.', 'تعرّف على المهن في الإمارات. استكشف طبيعة العمل والمهارات التي يمكنك تطويرها.'),
    },
    {
      number: '02',
      title: c('Make time to learn', 'خصّص وقتاً للتعلّم'),
      description: c('Turn an interest into a learning plan, with short lessons you can fit around your studies.', 'حوّل اهتمامك إلى خطة تعلّم، مع دروس قصيرة تناسب جدول دراستك.'),
    },
    {
      number: '03',
      title: c('Prepare for the opportunity', 'استعد للفرصة'),
      description: c('Save opportunities, practise interview answers and bring your experience into focus.', 'احفظ الفرص، وتدرّب على إجابات المقابلات، وتعلّم كيف تعرض خبراتك.'),
    },
  ];

  return (
    <div className="mw-public" dir={ar ? 'rtl' : 'ltr'} lang={language}>
      <div className="mw-public__inner">
        {login ? (
          <div className="mw-auth">
            <aside className="mw-auth__story" aria-labelledby="mw-auth-story-title">
              <p className="mw-public__eyebrow">{c('TawteenPro / Your career workspace', 'TawteenPro / مساحتك المهنية')}</p>
              <h2 id="mw-auth-story-title">{c('A place to work on what comes next.', 'مساحة للعمل على خطوتك القادمة.')}</h2>
              <p className="mw-auth__intro">{c('You do not need to have it all figured out. Start with an interest, and build from there.', 'لا تحتاج إلى معرفة كل شيء من البداية. ابدأ باهتمام، وابنِ عليه خطوتك التالية.')}</p>
              <ul className="mw-auth__benefits">
                <li>{c('Career directions worth exploring', 'مسارات مهنية تستحق الاستكشاف')}</li>
                <li>{c('A learning plan that fits your week', 'خطة تعلّم تناسب أسبوعك')}</li>
                <li>{c('Space to prepare for your next interview', 'مساحة للاستعداد لمقابلتك القادمة')}</li>
              </ul>
              <figure className="mw-auth__landscape"><img src="/masari-horizon.svg" width={920} height={700} alt={c('A dhow on the water beside the UAE skyline and dunes', 'مركب شراعي على المياه بجوار أفق الإمارات والكثبان')} /><figcaption>{c('Rooted here. Ready for what’s next.', 'من هنا، نحو الخطوة القادمة.')}</figcaption></figure>
              <p className="mw-auth__signature">{c('Made for your next step in the UAE.', 'لخطوتك القادمة في الإمارات.')}</p>
            </aside>
            <section className="mw-auth__access" aria-labelledby="mw-auth-title">
              <Link href="../sample-lesson" asChild>
                <a className="mw-public__text-link mw-auth__back"><span aria-hidden="true">{ar ? '→' : '←'}</span> {c('Explore a sample lesson', 'استكشف درساً تجريبياً')}</a>
              </Link>
              <div className="mw-auth__form">
                <img className="mw-auth__mascot" src="/masari-companion.png" width={144} height={144} alt={c('TawteenPro career companion', 'رفيق TawteenPro المهني')} />
                <p className="mw-public__eyebrow">{c('Student access', 'دخول الطلبة')}</p>
                <h1 id="mw-auth-title">{c('Your next step starts here.', 'خطوتك القادمة تبدأ هنا.')}</h1>
                <p className="mw-public__description">{c('Sign in to open your career workspace, saved opportunities and weekly plan.', 'سجّل الدخول لفتح مساحتك المهنية وفرصك المحفوظة وخطتك الأسبوعية.')}</p>
                {actionError && (
                  <p className="mw-auth__error" id="mw-auth-error" role="alert">
                    {t(actionError.messageKey, { defaultValue: actionError.fallbackMessage })}
                  </p>
                )}
                <button
                  className="mw-public__button mw-auth__google"
                  type="button"
                  disabled={isSigningIn}
                  aria-busy={isSigningIn}
                  aria-describedby={actionError ? 'mw-auth-error mw-auth-legal' : 'mw-auth-legal'}
                  onClick={() => void go()}
                >
                  {!isSigningIn && !canRetryBackendSync && <span className="mw-auth__provider" aria-hidden="true">G</span>}
                  {isSigningIn ? t('auth.signingIn') : canRetryBackendSync ? c('Retry connection', 'إعادة الاتصال') : t('auth.continueWithGoogle')}
                </button>
                <span className="mw-public__sr-only" role="status">{isSigningIn ? t('auth.signingIn') : ''}</span>
                <p className="mw-public__fine" id="mw-auth-legal">{t('auth.legalNotice')}</p>
                <div className="mw-auth__sample">
                  <p>{c('Want to take a look first?', 'تريد أن تستكشف أولاً؟')}</p>
                  <Link href="../sample-lesson" asChild>
                    <a className="mw-public__text-link">{c('Explore a lesson without an account', 'استكشف درساً دون حساب')} <span aria-hidden="true">{arrow}</span></a>
                  </Link>
                </div>
              </div>
              <p className="mw-public__fine mw-auth__language-note">{c('Your workspace is available in English and Arabic.', 'مساحتك متاحة بالعربية والإنجليزية.')}</p>
            </section>
          </div>
        ) : (
          <>
            <section className="mw-welcome" aria-labelledby="mw-welcome-title">
              <div className="mw-welcome__copy">
                <p className="mw-public__eyebrow"><span className="mw-public__marker" aria-hidden="true" />{c('Career direction / United Arab Emirates', 'التوجيه المهني / الإمارات العربية المتحدة')}</p>
                <h1 id="mw-welcome-title">{c('Your future.', 'مستقبلك.')}<br /><span>{c('A little clearer.', 'بوضوح أكبر.')}</span></h1>
                <p className="mw-public__description">{c('Find careers that interest you, build the skills to get there, and prepare for your next opportunity in the UAE.', 'اكتشف المهن التي تهمّك، وطوّر المهارات التي تحتاجها، واستعد لفرصتك القادمة في الإمارات.')}</p>
                <div className="mw-welcome__actions">
                  <button className="mw-public__button" type="button" disabled={isSigningIn} onClick={() => void go()}>{c('Get started', 'ابدأ الآن')} <span aria-hidden="true">{arrow}</span></button>
                  <Link href="../sample-lesson" asChild>
                    <a className="mw-public__text-link">{c('Try a free lesson', 'جرّب درساً مجانياً')} <span aria-hidden="true">{arrow}</span></a>
                  </Link>
                </div>
                <p className="mw-public__fine">{c('English & Arabic. No account needed for the sample lesson.', 'بالعربية والإنجليزية. لا تحتاج إلى حساب للدرس التجريبي.')}</p>
              </div>
              <figure className="mw-welcome__preview" aria-labelledby="mw-preview-caption">
                <figcaption id="mw-preview-caption"><span>{c('From interest to action', 'من الاهتمام إلى العمل')}</span><span className="mw-welcome__example">{c('An example path', 'مثال لمسار')}</span></figcaption>
                <img className="mw-welcome__landscape" src="/masari-horizon.svg" width={920} height={700} alt={c('The UAE coast, skyline and dunes', 'ساحل الإمارات وأفقها وكثبانها')} />
                <div className="mw-welcome__path-title">
                  <p className="mw-public__eyebrow">{c('An interest in', 'اهتمام بمجال')}</p>
                  <h2>{c('Technology & data', 'التقنية والبيانات')}</h2>
                  <p>{c('What could that look like for you?', 'كيف يمكن أن يبدو مسارك في هذا المجال؟')}</p>
                </div>
                <ol className="mw-welcome__path">
                  <li><span aria-hidden="true">01</span><div><small>{c('Explore the role', 'استكشف المهنة')}</small><h3>{c('Data analyst', 'محلّل بيانات')}</h3><p>{c('Understand how data helps teams make decisions.', 'افهم كيف تساعد البيانات الفرق على اتخاذ القرارات.')}</p></div></li>
                  <li><span aria-hidden="true">02</span><div><small>{c('Build a foundation', 'ابنِ أساساً')}</small><h3>{c('Start with spreadsheets', 'ابدأ بجداول البيانات')}</h3><p>{c('Learn to organise information and spot patterns.', 'تعلّم تنظيم المعلومات واكتشاف الأنماط.')}</p></div></li>
                  <li><span aria-hidden="true">03</span><div><small>{c('Prepare to apply', 'استعد للتقديم')}</small><h3>{c('Tell the story behind the numbers', 'اروِ القصة وراء الأرقام')}</h3><p>{c('Practise explaining a project in an interview.', 'تدرّب على شرح مشروع خلال مقابلة.')}</p></div></li>
                </ol>
                <p className="mw-welcome__preview-note">{c('Your own path starts with your interests.', 'مسارك الخاص يبدأ باهتماماتك.')}</p>
              </figure>
            </section>
            <section className="mw-welcome__approach" aria-labelledby="mw-approach-title">
              <div>
                <p className="mw-public__eyebrow">{c('Inside your workspace', 'داخل مساحتك')}</p>
                <h2 id="mw-approach-title">{c('Not the whole future. Just the next step.', 'ليس المستقبل كله. فقط الخطوة القادمة.')}</h2>
                <p className="mw-public__description">{c('Keep your career exploration, learning and preparation in one place.', 'اجمع استكشافك المهني وتعلّمك واستعدادك في مكان واحد.')}</p>
              </div>
              <ol className="mw-welcome__steps">
                {highlights.map(({ number, title, description }) => (
                  <li key={number}><span className="mw-welcome__step-number" aria-hidden="true">{number}</span><div><h3>{title}</h3><p>{description}</p></div></li>
                ))}
              </ol>
            </section>
          </>
        )}
        <footer className="mw-public__footer"><span>{c('TawteenPro · Career Compass UAE', 'TawteenPro · بوصلة المسار المهني في الإمارات')}</span><span>{c('Explore. Learn. Prepare.', 'استكشف. تعلّم. استعد.')}</span></footer>
      </div>
    </div>
  );
}
