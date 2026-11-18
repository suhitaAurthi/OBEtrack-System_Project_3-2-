// zip.js — a small ZIP reader / writer for .xlsx files.
//
// An .xlsx is a ZIP of XML files. To fill in the department workbook the app
// only touches the few sheets that hold inputs; every other entry (the big
// calculation sheets, styles, charts) is copied through still compressed,
// so exporting a 20 MB workbook stays fast on a phone.

import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

let CRC_TABLE = null;
export function crc32(bytes) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// readZip(bytes) → { names: [..], has(name), text(name), bytes(name), entries }
export function readZip(data) {
  let eocd = -1;
  for (let i = data.length - 22; i >= Math.max(0, data.length - 22 - 65535); i -= 1) {
    if (u32(data, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('This is not an Excel (.xlsx) file.');
  const count = u16(data, eocd + 10);
  let p = u32(data, eocd + 16);
  const entries = {};
  const names = [];
  for (let i = 0; i < count; i += 1) {
    if (u32(data, p) !== 0x02014b50) throw new Error('The Excel file is damaged.');
    const method = u16(data, p + 10);
    const crc = u32(data, p + 16);
    const csize = u32(data, p + 20);
    const usize = u32(data, p + 24);
    const nameLen = u16(data, p + 28);
    const extraLen = u16(data, p + 30);
    const commentLen = u16(data, p + 32);
    const local = u32(data, p + 42);
    const name = strFromU8(data.subarray(p + 46, p + 46 + nameLen));
    const start = local + 30 + u16(data, local + 26) + u16(data, local + 28);
    entries[name] = { name, method, crc, csize, usize, raw: data.subarray(start, start + csize) };
    names.push(name);
    p += 46 + nameLen + extraLen + commentLen;
  }
  const bytesOf = (name) => {
    const e = entries[name];
    if (!e) return null;
    if (e.method === 0) return e.raw;
    if (e.method === 8) return inflateSync(e.raw, { out: new Uint8Array(e.usize) });
    throw new Error('Unsupported compression in the Excel file.');
  };
  return {
    names,
    entries,
    has: (name) => Boolean(entries[name]),
    bytes: bytesOf,
    text: (name) => {
      const b = bytesOf(name);
      return b ? strFromU8(b) : null;
    },
  };
}

// writeZip(zip, changes) → Uint8Array. `changes` maps entry name → new text
// (string) or bytes; names not in the original are added. Unchanged entries
// are copied as they are, without being decompressed.
export function writeZip(zip, changes = {}) {
  const out = [];
  const central = [];
  let offset = 0;
  const push = (chunk) => { out.push(chunk); offset += chunk.length; };
  const names = [...zip.names, ...Object.keys(changes).filter((n) => !zip.entries[n])];

  names.forEach((name) => {
    let e = zip.entries[name];
    if (Object.prototype.hasOwnProperty.call(changes, name)) {
      const raw = typeof changes[name] === 'string' ? strToU8(changes[name]) : changes[name];
      const packed = deflateSync(raw, { level: 6 });
      e = { name, method: 8, crc: crc32(raw), csize: packed.length, usize: raw.length, raw: packed };
    }
    const nameBytes = strToU8(name);
    const head = new Uint8Array(30 + nameBytes.length);
    const hv = new DataView(head.buffer);
    hv.setUint32(0, 0x04034b50, true);
    hv.setUint16(4, 20, true); // version needed
    hv.setUint16(6, 0x0800, true); // UTF-8 names
    hv.setUint16(8, e.method, true);
    hv.setUint16(10, 0, true); // time
    hv.setUint16(12, 0x5c21, true); // date: 2026-01-01
    hv.setUint32(14, e.crc, true);
    hv.setUint32(18, e.csize, true);
    hv.setUint32(22, e.usize, true);
    hv.setUint16(26, nameBytes.length, true);
    hv.setUint16(28, 0, true);
    head.set(nameBytes, 30);

    const cen = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cen.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, e.method, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5c21, true);
    cv.setUint32(16, e.crc, true);
    cv.setUint32(20, e.csize, true);
    cv.setUint32(24, e.usize, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cen.set(nameBytes, 46);
    central.push(cen);

    push(head);
    push(e.raw);
  });

  const cdStart = offset;
  central.forEach(push);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, names.length, true);
  ev.setUint16(10, names.length, true);
  ev.setUint32(12, offset - cdStart, true);
  ev.setUint32(16, cdStart, true);
  push(end);

  const result = new Uint8Array(offset);
  let at = 0;
  out.forEach((chunk) => { result.set(chunk, at); at += chunk.length; });
  return result;
}

// ─── base64 (no atob/btoa needed, so it also runs on Hermes) ───────────────
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
let B64_REV = null;

export function base64ToBytes(b64) {
  if (!B64_REV) {
    B64_REV = new Uint8Array(128);
    for (let i = 0; i < 64; i += 1) B64_REV[B64.charCodeAt(i)] = i;
  }
  let len = b64.length;
  while (len > 0 && (b64[len - 1] === '=' || b64[len - 1] === '\n')) len -= 1;
  const out = new Uint8Array(Math.floor((len * 3) / 4));
  let o = 0;
  for (let i = 0; i < len; i += 4) {
    const a = B64_REV[b64.charCodeAt(i)];
    const b = B64_REV[b64.charCodeAt(i + 1)];
    const c = i + 2 < len ? B64_REV[b64.charCodeAt(i + 2)] : 0;
    const d = i + 3 < len ? B64_REV[b64.charCodeAt(i + 3)] : 0;
    out[o] = (a << 2) | (b >> 4);
    if (i + 2 < len) out[o + 1] = ((b & 15) << 4) | (c >> 2);
    if (i + 3 < len) out[o + 2] = ((c & 3) << 6) | d;
    o += 3;
  }
  return out;
}

export function bytesToBase64(bytes) {
  const parts = [];
  for (let i = 0; i < bytes.length; i += 3 * 4096) {
    let s = '';
    const end = Math.min(bytes.length, i + 3 * 4096);
    for (let j = i; j < end; j += 3) {
      const a = bytes[j];
      const b = j + 1 < bytes.length ? bytes[j + 1] : 0;
      const c = j + 2 < bytes.length ? bytes[j + 2] : 0;
      s += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)];
      s += j + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : '=';
      s += j + 2 < bytes.length ? B64[c & 63] : '=';
    }
    parts.push(s);
  }
  return parts.join('');
}
