import React, { useEffect, useState } from 'react';
import { SecondaryButton } from '@/components/ui';
import { apiClient } from '@/services/apiClient';
import type { MaterialPreviewProps } from './WebMaterialPreview';

export default function WebMaterialPreview({ lecture, asset, mime, label, retryLabel }: MaterialPreviewProps) {
  const [attempt, load] = useState(0), [url, setUrl] = useState(''), [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!attempt) return;
    let active = true, owned = '';
    setFailed(false);
    void apiClient.downloadLectureBlob(lecture, asset).then(blob => {
      if (active) { owned = URL.createObjectURL(blob.slice(0, blob.size, mime)); setUrl(owned); }
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; if (owned) URL.revokeObjectURL(owned); };
  }, [attempt, lecture, asset, mime]);
  if (!url) return <SecondaryButton label={failed ? retryLabel : label} loading={!!attempt && !failed} onPress={() => load(i => i+1)} />;
  return mime === 'video/mp4' ? <video controls playsInline src={url} aria-label={label} style={{width:'100%'}} /> : <iframe title={label} src={url} style={{width:'100%',height:'65vh',border:0}} />;
}
