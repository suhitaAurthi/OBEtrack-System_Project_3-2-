// files.js — save a generated file and hand it to the user, and pick a file
// to import. On a phone the file goes to the share sheet (Drive, e-mail,
// Files …); in a browser it downloads.
import { Platform } from 'react-native';

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const safeFileName = (name) => String(name).replace(/[^A-Za-z0-9._-]+/g, '_').replace(/_+/g, '_');

// saveAndShare(bytes, 'CSE3209.xlsx') → { ok, message }
export async function saveAndShare(bytes, fileName, mime = XLSX_MIME) {
  const name = safeFileName(fileName);
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return { ok: true, message: `${name} downloaded.` };
  }
  const { File, Paths } = require('expo-file-system');
  const Sharing = require('expo-sharing');
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(bytes);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: mime, dialogTitle: name, UTI: 'org.openxmlformats.spreadsheetml.sheet' });
    return { ok: true, message: `${name} is ready.` };
  }
  return { ok: true, message: `Saved to ${file.uri}` };
}

export const DOC_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

// pickDocument() → { name, size, mime, uri, webFile } or null — a report to
// upload (PDF or Word). The file itself is read by the upload, not here.
export async function pickDocument() {
  if (Platform.OS === 'web') {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.pdf,.doc,.docx';
      input.onchange = () => {
        const f = input.files && input.files[0];
        resolve(f ? { name: f.name, size: f.size, mime: f.type || 'application/pdf', uri: URL.createObjectURL(f), webFile: f } : null);
      };
      input.click();
    });
  }
  const DocumentPicker = require('expo-document-picker');
  const res = await DocumentPicker.getDocumentAsync({ type: DOC_TYPES, copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets || !res.assets.length) return null;
  const a = res.assets[0];
  return { name: a.name || 'document.pdf', size: a.size || null, mime: a.mimeType || 'application/pdf', uri: a.uri };
}

export function formatSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// pickXlsx() → { name, bytes } or null when the user cancels.
export async function pickXlsx() {
  if (Platform.OS === 'web') {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.xlsx';
      input.onchange = () => {
        const f = input.files && input.files[0];
        if (!f) return resolve(null);
        const reader = new FileReader();
        reader.onload = () => resolve({ name: f.name, bytes: new Uint8Array(reader.result) });
        reader.onerror = () => resolve(null);
        reader.readAsArrayBuffer(f);
        return undefined;
      };
      input.click();
    });
  }
  const DocumentPicker = require('expo-document-picker');
  const { File } = require('expo-file-system');
  const res = await DocumentPicker.getDocumentAsync({ type: [XLSX_MIME, 'application/octet-stream', '*/*'], copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets || !res.assets.length) return null;
  const asset = res.assets[0];
  const bytes = await new File(asset.uri).bytes();
  return { name: asset.name || 'workbook.xlsx', bytes };
}
