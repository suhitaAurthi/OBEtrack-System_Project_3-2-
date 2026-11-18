// storage.js — keeps the app's data on the device between launches.
// (Until the Laravel API exists this is the only copy of entered marks, so
// every change is written here.) All calls are safe to fail: if storage is
// unavailable the app simply runs from memory.
import AsyncStorage from '@react-native-async-storage/async-storage';

export async function loadJson(key) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export async function saveJson(key, value) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

// Several values at once: { key: value } → one write.
export async function saveMany(map) {
  try {
    await AsyncStorage.multiSet(Object.keys(map).map((k) => [k, JSON.stringify(map[k])]));
    return true;
  } catch (e) {
    return false;
  }
}

export async function loadMany(keys) {
  try {
    const pairs = await AsyncStorage.multiGet(keys);
    const out = {};
    pairs.forEach(([k, v]) => { if (v) out[k] = JSON.parse(v); });
    return out;
  } catch (e) {
    return {};
  }
}

export async function keysWithPrefix(prefix) {
  try {
    return (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(prefix));
  } catch (e) {
    return [];
  }
}

export async function removeKeys(keys) {
  try {
    await AsyncStorage.multiRemove(keys);
  } catch (e) {
    // nothing to clean up
  }
}

export const STORAGE_KEYS = {
  department: 'obetrack.department.v1',
  // one key per course book, so no single value grows past Android's ~2 MB
  // row limit however many courses the department runs
  bookPrefix: 'obetrack.book.v1.',
  attendance: 'obetrack.attendance.v1',
};
