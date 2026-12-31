import React from 'react';
import {Link} from 'expo-router';
import {useAppLocale} from '@/hooks/useAppLocale';
export default function MissingPage(){const {isRTL:ar}=useAppLocale();return <div className="desk-recovery"><small>404 · TawteenPro</small><h1>{ar?'لم نجد هذه الصفحة':'Page not found'}</h1><p>{ar?'ربما تغيّر الرابط. يمكنك العودة إلى مساحتك أو تجربة درس.':'This link may have changed. Return to your workspace or explore the sample lesson.'}</p><div className="ms-actions"><Link href="/" asChild><a className="ms-primary">{ar?'الرئيسية':'Go home'}</a></Link><Link href="../sample-lesson" asChild><a className="ms-secondary">{ar?'درس تجريبي':'Sample lesson'}</a></Link></div></div>;}
