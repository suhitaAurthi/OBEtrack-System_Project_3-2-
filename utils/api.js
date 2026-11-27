// api.js — the Laravel backend (backend/).
//
// The app runs ONLINE when EXPO_PUBLIC_API_URL is set (in a .env file at the
// project root, e.g. EXPO_PUBLIC_API_URL=http://192.168.0.105:8000) and
// OFFLINE with the built-in demo data otherwise. Everything else in the app
// works the same either way; only the contexts talk to this file.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '');
export const ONLINE = Boolean(API_URL);

const SESSION_KEY = 'obetrack.session.v1';
let token = null;

export class ApiError extends Error {
  constructor(message, status, body) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export async function loadSession() {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    const s = raw ? JSON.parse(raw) : null;
    token = s ? s.token : null;
    return s;
  } catch (e) {
    return null;
  }
}

async function saveSession(s) {
  token = s ? s.token : null;
  try {
    if (s) await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else await AsyncStorage.removeItem(SESSION_KEY);
  } catch (e) {
    // the session then lasts until the app closes
  }
}

function messageOf(status, body) {
  if (body && body.errors) {
    const first = Object.values(body.errors)[0];
    if (Array.isArray(first) && first[0]) return first[0];
  }
  if (body && body.message) return body.message;
  if (status === 401) return 'Your session has ended. Please log in again.';
  if (status === 403) return 'You are not allowed to do this.';
  return `The server answered ${status}.`;
}

export async function api(method, path, body, { form, timeout = 20000 } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json';
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeout) : null;
  let res;
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method,
      headers,
      body: form || (body !== undefined ? JSON.stringify(body) : undefined),
      signal: ctrl ? ctrl.signal : undefined,
    });
  } catch (e) {
    throw new ApiError(`Can't reach the server at ${API_URL}. Check the connection.`, 0);
  } finally {
    if (timer) clearTimeout(timer);
  }
  let data = null;
  try {
    data = await res.json();
  } catch (e) {
    data = null;
  }
  if (!res.ok) throw new ApiError(messageOf(res.status, data), res.status, data);
  return data;
}

export async function login(role, username, password) {
  const data = await api('POST', '/login', { role, username: username.trim(), password, device: `${Platform.OS} app` });
  await saveSession({ token: data.token, user: data.user });
  return data.user;
}

export async function logout(pushToken) {
  try {
    if (token) await api('POST', '/logout', pushToken ? { pushToken } : {});
  } catch (e) {
    // signing out locally is enough
  }
  await saveSession(null);
}

// A file picked with utils/files.js pickDocument() → multipart form.
export function fileForm(file, fields = {}) {
  const form = new FormData();
  Object.keys(fields).forEach((k) => form.append(k, fields[k]));
  if (file.webFile) form.append('file', file.webFile, file.name);
  else form.append('file', { uri: file.uri, name: file.name, type: file.mime || 'application/octet-stream' });
  return form;
}
