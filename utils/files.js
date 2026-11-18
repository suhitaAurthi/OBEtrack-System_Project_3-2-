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
