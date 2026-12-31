import { downloadBlob } from '@/utils/browserDownload';
import * as Crypto from 'expo-crypto';
import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { isApiBaseUrlConfigured, publicConfig } from '@/config/env';
import { secureTokenStorage } from '@/services/secureTokenStorage';
import type { ExportFormat } from './cvClient';

const mime = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', txt: 'text/plain' };

type Source = { format: ExportFormat; path: string } | { format: 'txt'; text: string } | { format: 'pdf'; base64: string; label: string };

export async function savePrivateFile(source: Source, unavailable: string, active: () => boolean) {
  const filename = 'base64' in source ? `${source.label}.pdf` : `TawteenPro-${source.format === 'txt' ? 'portfolio' : 'CV'}.${source.format}`;
  let url = '', headers: Record<string, string> = {};
  if ('path' in source) {
    // The export POST refreshes the app's token. Never put credentials in a download link.
    const token = await secureTokenStorage.getAuthToken();
    if (!isApiBaseUrlConfigured() || !token) throw new Error(unavailable);
    url = `${publicConfig.apiBaseUrl}${source.path}`;
    headers = { Authorization: `Bearer ${token}` };
  }
  if (!active()) return;
  if (Platform.OS === 'web') {
    let blob: Blob;
    if (source.format === 'txt') blob = new Blob([source.text], { type: 'text/plain;charset=utf-8' });
    else if ('base64' in source) blob = new Blob([Uint8Array.from(atob(source.base64), c => c.charCodeAt(0))], { type: mime.pdf });
    else {
      const response = await fetch(url, { headers, cache: 'no-store' });
      if (!response.ok) throw new Error(unavailable);
      blob = await response.blob();
    }
    if (!active()) return;
    downloadBlob(blob, filename);
    return;
  }
  if (!FS.cacheDirectory || !(await Sharing.isAvailableAsync())) throw new Error(unavailable);
  const directory = `${FS.cacheDirectory}branding-${Crypto.randomUUID()}/`;
  const uri = `${directory}${filename}`;
  await FS.makeDirectoryAsync(directory);
  let shared = false;
  try {
    if (source.format === 'txt') await FS.writeAsStringAsync(uri, source.text);
    else if ('base64' in source) await FS.writeAsStringAsync(uri, source.base64, { encoding: FS.EncodingType.Base64 });
    else if ((await FS.downloadAsync(url, uri, { headers })).status !== 200) throw new Error(unavailable);
    if (!active()) return;
    await Sharing.shareAsync(uri, { mimeType: mime[source.format], dialogTitle: filename });
    shared = true;
  } finally {
    // Android's chooser may resolve before the receiving app has read the cache file.
    if (!shared || Platform.OS !== 'android') await FS.deleteAsync(directory, { idempotent: true });
  }
}
