// DepartmentContext.js — the department's shared data: teachers, the
// coordinator, course offerings (with the head's approval), course books
// (marks + CO/PO mapping), student feedback, project marks and documents.
//
// Two modes (utils/api.js):
//   ONLINE   EXPO_PUBLIC_API_URL is set → everything comes from and goes to
//            the Laravel backend (backend/). Sign-in is real; each role only
//            receives what it may see. Book edits are sent as small diffs.
//   OFFLINE  no API URL → the built-in demo, kept on this device.
//
// Actions (each is one backend call online):
//   addTeacher / removeTeacher / setCoordinator   head only
//   saveOffering / deleteOffering                 coordinator → goes to the head
//   reviewOffering                                head: approve or ask for edits
//   updateBook                                    course teachers
//   submitFeedback                                students (anonymous)
//   setProjectMarks                               project supervisors
//   setProjectGithub / uploadProjectDocument      project team members
//   postDeptNotice / pinDeptNotice / deleteDeptNotice   head and coordinator
//   saveObeTargets                                head
//   setChecklistItem                              head (CO-PO mapping) / course teachers
//   logActivity                                   head and coordinator portals

import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Platform } from 'react-native';
import {
  SEED_COORDINATOR_ID,
  SEED_FACULTY,
  SEED_OFFERINGS,
  isLive,
  setBatches,
  setFaculty,
  setOfferings,
  setServerStudents,
} from '../data/attendanceData';
import { clearRosterCache, getRoster } from '../utils/attendance';
import { bookIdFor, newBook, seedDemoBooks } from '../utils/obeBook';
import { feedbackKey, seedFeedback } from '../utils/feedback';
import { seedProjectMarks, setServerTeams } from '../utils/projects';
import { STORAGE_KEYS, keysWithPrefix, loadJson, loadMany, removeKeys, saveJson, saveMany } from '../utils/storage';
import { nowLocalISO } from '../utils/dates';
import * as API from '../utils/api';
import { bookForServer, diffBook } from '../utils/bookSync';
import { currentPushToken, registerForPush } from '../utils/push';

const SCHEMA = 2;
const DepartmentContext = createContext(null);

function emptyState() {
  setFaculty([]);
  setOfferings([]);
  clearRosterCache();
  return { faculty: [], coordinatorId: null, offerings: [], books: {}, feedback: [], feedbackGiven: {}, projectMarks: {}, projectInfo: {}, adminWorkspace: null, deptNotices: [], obeTargets: null, activity: [] };
}

function seedState() {
  const faculty = SEED_FACULTY.map((f) => ({ ...f }));
  const offerings = SEED_OFFERINGS.map((o) => ({ ...o }));
  setFaculty(faculty);
  setOfferings(offerings);
  clearRosterCache();
  const fb = seedFeedback(offerings, getRoster);
  return {
    faculty,
    coordinatorId: SEED_COORDINATOR_ID,
    offerings,
    books: seedDemoBooks(offerings, getRoster),
    feedback: fb.list,
    feedbackGiven: fb.given,
    projectMarks: seedProjectMarks(),
    projectInfo: {},
    // online only (the offline demo keeps these inside the head / coordinator portal)
    deptNotices: [],
    obeTargets: null,
    activity: [],
  };
}

function reducer(state, action) {
  switch (action.type) {
    case 'HYDRATE':
      return { ...state, ...action.state };
    case 'RESET':
      return seedState();
    case 'CLEAR':
      return emptyState();

    case 'ADD_TEACHER':
      return { ...state, faculty: [...state.faculty, action.teacher] };

    case 'UPDATE_TEACHER':
      return { ...state, faculty: state.faculty.map((f) => (f.id === action.teacher.id ? { ...f, ...action.teacher } : f)) };

    case 'SET_OFFERINGS':
      return { ...state, offerings: action.offerings };

    case 'ADMIN_WORKSPACE':
      return { ...state, adminWorkspace: action.workspace };

    case 'DEPT_NOTICES':
      return { ...state, deptNotices: action.fn(state.deptNotices || []) };

    case 'OBE_TARGETS':
      return { ...state, obeTargets: action.targets };

    case 'ACTIVITY':
      return { ...state, activity: [action.entry, ...(state.activity || [])].slice(0, 300) };

    case 'REMOVE_TEACHER': {
      const offerings = state.offerings.map((o) => {
        if (!o.teacherIds.includes(action.id)) return o;
        const teacherIds = o.teacherIds.filter((t) => t !== action.id);
        // A live course left without a teacher goes back to the coordinator.
        return teacherIds.length || o.archived
          ? { ...o, teacherIds }
          : { ...o, teacherIds, status: 'changes', headNote: 'The teacher was removed. Assign another teacher.' };
      });
      return {
        ...state,
        faculty: state.faculty.filter((f) => f.id !== action.id),
        coordinatorId: state.coordinatorId === action.id ? null : state.coordinatorId,
        offerings: offerings.map((o) => (o.sectionTeachers
          ? { ...o, sectionTeachers: { A: o.sectionTeachers.A.filter((t) => t !== action.id), B: o.sectionTeachers.B.filter((t) => t !== action.id) } }
          : o)),
      };
    }

    case 'SET_COORDINATOR':
      return { ...state, coordinatorId: action.id };

    case 'SAVE_OFFERING': {
      const exists = state.offerings.some((o) => o.id === action.offering.id);
      const offerings = exists
        ? state.offerings.map((o) => (o.id === action.offering.id ? action.offering : o))
        : [...state.offerings, action.offering];
      return { ...state, offerings };
    }

    case 'DELETE_OFFERING':
      return { ...state, offerings: state.offerings.filter((o) => o.id !== action.id) };

    case 'UPDATE_BOOK': {
      const current = state.books[action.id] || action.base;
      const next = action.fn(current);
      if (next === current && state.books[action.id]) return state;
      return { ...state, books: { ...state.books, [action.id]: { ...next, updatedAt: action.at, updatedBy: action.by } } };
    }

    case 'SET_BOOK':
      return { ...state, books: { ...state.books, [action.id]: action.book } };

    case 'ADD_FEEDBACK':
      return {
        ...state,
        feedback: [...state.feedback, action.entry],
        feedbackGiven: { ...state.feedbackGiven, [action.key]: true },
      };

    case 'SET_PROJECT_MARKS': {
      const course = state.projectMarks[action.courseId] || {};
      const mine = { ...(course[action.roll] || {}), ...action.patch };
      Object.keys(mine).forEach((k) => { if (mine[k] == null) delete mine[k]; });
      return { ...state, projectMarks: { ...state.projectMarks, [action.courseId]: { ...course, [action.roll]: mine } } };
    }

    case 'SET_PROJECT_INFO': {
      const cur = state.projectInfo[action.teamKey] || { github: null, documents: [] };
      return { ...state, projectInfo: { ...state.projectInfo, [action.teamKey]: { ...cur, ...action.patch } } };
    }

    default:
      return state;
  }
}

let counter = 0;
const newId = (prefix) => {
  counter += 1;
  return `${prefix}${Date.now().toString(36)}${counter}`;
};

// Books that nobody has edited yet: built from the curriculum on first use.
const DEFAULT_BOOKS = new Map();
function defaultBook(offering) {
  const id = bookIdFor(offering);
  if (!DEFAULT_BOOKS.has(id)) {
    DEFAULT_BOOKS.set(id, newBook({ courseId: offering.courseId, batchId: offering.batchId, session: offering.session, year: offering.year, term: offering.term }));
  }
  return DEFAULT_BOOKS.get(id);
}

// Students of a book = roster of its theory offering plus anyone who is only
// on the sessional's roster (a workbook has one roll list).
const BOOK_ROSTERS = new Map();
function bookRoster(offerings, offering) {
  const id = bookIdFor(offering);
  let mine = offerings.filter((o) => bookIdFor(o) === id && o.status === 'approved');
  if (!mine.length) mine = [offering];
  const key = `${id}#${mine.map((o) => `${o.id}:${(o.extraRolls || []).join(',')}`).join('|')}`;
  if (BOOK_ROSTERS.has(key)) return BOOK_ROSTERS.get(key);
  const primary = mine.find((o) => o.type === 'theory') || mine[0];
  const list = [...getRoster(primary)];
  mine.forEach((o) => getRoster(o).forEach((st) => { if (!list.some((x) => x.roll === st.roll)) list.push(st); }));
  BOOK_ROSTERS.set(key, list);
  return list;
}

export function DepartmentProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, API.ONLINE ? emptyState : seedState);
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState(null); // online: { token, user }
  const [syncError, setSyncError] = useState(null);
  const [syncing, setSyncing] = useState(0);
  const [attendanceFeed, setAttendanceFeed] = useState({ rev: 0, sessions: [], warnings: [] });
  // Where each course book's latest edit is: book id → { state, message, at }
  //   state: 'pending' (waiting to be sent) | 'saving' | 'saved'
  //          | 'retrying' (no connection; tried again shortly) | 'failed' (refused)
  // For screens that show save progress (the desktop marks grid).
  const [bookStatus, setBookStatus] = useState({});
  const markBook = useCallback((id, state, message = null) => {
    setBookStatus((m) => ({ ...m, [id]: { state, message, at: nowLocalISO() } }));
  }, []);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Keep the plain data helpers (facultyById, OFFERINGS, getRoster …) in step
  // with the store before any screen renders with the new state.
  const synced = useRef({});
  if (synced.current.faculty !== state.faculty || synced.current.offerings !== state.offerings) {
    setFaculty(state.faculty);
    setOfferings(state.offerings);
    clearRosterCache();
    BOOK_ROSTERS.clear();
    synced.current = { faculty: state.faculty, offerings: state.offerings };
  }

  // ── online: sign-in, bootstrap ────────────────────────────────────────
  const serverBooks = useRef({}); // id → book as the server last confirmed it

  const applyBootstrap = useCallback((data) => {
    // A book with changes the server hasn't confirmed yet (a save waiting or
    // retrying) keeps the local copy and its base, so a reload during an
    // outage doesn't drop the teacher's marks; its save goes on as before.
    const local = stateRef.current.books;
    const unsaved = Object.keys(local).filter((id) => {
      const base = serverBooks.current[id];
      return base && base !== local[id] && diffBook(base, local[id]).length > 0;
    });
    const books = {};
    const bases = {};
    Object.keys(data.books || {}).forEach((id) => { books[id] = data.books[id]; bases[id] = data.books[id]; });
    unsaved.forEach((id) => {
      if (!books[id]) return; // no longer this login's course
      books[id] = local[id];
      bases[id] = serverBooks.current[id];
    });
    serverBooks.current = bases;
    DEFAULT_BOOKS.clear();
    // the real batches, students and project teams (rosters are built from them)
    setBatches(data.batches);
    setServerStudents(data.students || []);
    setServerTeams(data.projectTeams || []);
    clearRosterCache();
    BOOK_ROSTERS.clear();
    dispatch({
      type: 'HYDRATE',
      state: {
        faculty: data.faculty || [],
        coordinatorId: data.coordinatorId || null,
        offerings: data.offerings || [],
        books,
        feedback: data.feedback || [],
        feedbackGiven: data.feedbackGiven || {},
        projectMarks: data.projectMarks || {},
        projectInfo: data.projectInfo || {},
        adminWorkspace: data.adminWorkspace || null,
        deptNotices: data.deptNotices || [],
        obeTargets: data.obeTargets || null,
        activity: data.activity || [],
      },
    });
    setAttendanceFeed((f) => ({ rev: f.rev + 1, sessions: data.sessions || [], warnings: data.warnings || [] }));
  }, []);

  const reload = useCallback(async () => {
    if (!API.ONLINE) return;
    const data = await API.api('GET', '/bootstrap', undefined, { timeout: 40000 });
    applyBootstrap(data);
  }, [applyBootstrap]);

  const login = useCallback(async (role, username, password) => {
    const user = await API.login(role, username, password);
    await reload();
    setSession({ user });
    if (user.role === 'student') registerForPush();
    return user;
  }, [reload]);

  const logout = useCallback(async () => {
    if (!API.ONLINE) return;
    Object.keys(bookTimers.current).forEach((id) => clearTimeout(bookTimers.current[id])); // eslint-disable-line no-use-before-define
    await API.logout(currentPushToken());
    setSession(null);
    serverBooks.current = {};
    setBookStatus({});
    dispatch({ type: 'CLEAR' });
    setAttendanceFeed((f) => ({ rev: f.rev + 1, sessions: [], warnings: [] }));
  }, []);

  // ── load: restore a signed-in session (online) or the saved demo (offline)
  const savedBooks = useRef({});
  useEffect(() => {
    let alive = true;
    (async () => {
      if (API.ONLINE) {
        const s = await API.loadSession();
        if (s && s.token) {
          try {
            const me = await API.api('GET', '/me');
            await reload();
            if (alive) setSession({ user: me.user });
            if (me.user.role === 'student') registerForPush();
          } catch (e) {
            // Only a refused token ends the session. No connection or a server
            // problem keeps it: the next start signs in again by itself.
            if (e.status === 401) await API.logout();
            else if (alive) setSyncError(e.message || "Can't reach the server.");
          }
        }
        if (alive) setReady(true);
        return;
      }
      // Offline: one small record (teachers, offerings, feedback, project
      // marks) plus one record per course book; only changed books are written.
      const saved = await loadJson(STORAGE_KEYS.department);
      if (saved && saved.schema === SCHEMA && saved.state) {
        const keys = (saved.bookIds || []).map((id) => STORAGE_KEYS.bookPrefix + id);
        const stored = keys.length ? await loadMany(keys) : {};
        const books = {};
        (saved.bookIds || []).forEach((id) => { if (stored[STORAGE_KEYS.bookPrefix + id]) books[id] = stored[STORAGE_KEYS.bookPrefix + id]; });
        if (!alive) return;
        savedBooks.current = { ...books };
        dispatch({ type: 'HYDRATE', state: { ...saved.state, books } });
      }
      if (alive) setReady(true);
    })();
    return () => { alive = false; };
  }, [reload]);

  // Offline: write the demo (only changed books) to this device's storage.
  const persistOffline = useCallback(() => {
    const { books, ...rest } = stateRef.current;
    const changed = {};
    Object.keys(books).forEach((id) => {
      if (savedBooks.current[id] !== books[id]) changed[STORAGE_KEYS.bookPrefix + id] = books[id];
    });
    saveMany(changed).then((ok) => { if (ok) Object.keys(books).forEach((id) => { savedBooks.current[id] = books[id]; }); });
    saveJson(STORAGE_KEYS.department, { schema: SCHEMA, state: rest, bookIds: Object.keys(books) });
  }, []);

  useEffect(() => {
    if (!ready || API.ONLINE) return undefined;
    const t = setTimeout(persistOffline, 600);
    return () => clearTimeout(t);
  }, [state, ready, persistOffline]);

  // Runs an online call; shows its error in the sync banner and rethrows.
  const call = useCallback(async (fn) => {
    setSyncing((n) => n + 1);
    try {
      const out = await fn();
      setSyncError(null);
      return out;
    } catch (e) {
      setSyncError(e.message || 'Something went wrong.');
      throw e;
    } finally {
      setSyncing((n) => n - 1);
    }
  }, []);

  // ── book sync (online): send what changed, a moment after the last edit ──
  // One save per book at a time: a second save waits for the first, so two
  // requests for the same marks can never reach the server out of order.
  // A save that can't get through (no connection, server error, too many
  // requests) is kept and tried again; only a refusal (403 / 422 …) gives
  // the server's copy back.
  const bookTimers = useRef({});
  const flushRef = useRef(null); // flushBook, for the retry timer inside sendBook
  const bookQueue = useRef({}); // id → the save running (or queued) for that book
  const sendBook = useCallback(async (id, opts = {}) => {
    const current = stateRef.current.books[id];
    if (!current) return;
    const base = serverBooks.current[id];
    try {
      if (!base) {
        markBook(id, 'saving');
        await call(() => API.api('PUT', `/books/${encodeURIComponent(id)}`, { book: bookForServer(current) }, opts));
        serverBooks.current[id] = current;
        if (stateRef.current.books[id] === current) markBook(id, 'saved');
        return;
      }
      const sets = diffBook(base, current);
      if (!sets.length) {
        if (stateRef.current.books[id] === current) markBook(id, 'saved');
        return;
      }
      markBook(id, 'saving');
      await call(() => API.api('PATCH', `/books/${encodeURIComponent(id)}`, { sets }, opts));
      // What was sent is now the server's copy; edits made meanwhile are
      // diffed against it by the next save in the queue.
      serverBooks.current[id] = current;
      if (stateRef.current.books[id] === current) markBook(id, 'saved');
    } catch (e) {
      if (API.isRetryable(e)) {
        // offline for a moment, or the server had a problem: nothing is lost,
        // the same changes are sent again shortly (sending them twice is harmless)
        markBook(id, 'retrying', e.message);
        clearTimeout(bookTimers.current[id]);
        bookTimers.current[id] = setTimeout(() => flushRef.current(id), 5000);
        return;
      }
      markBook(id, 'failed', e.message || 'The server refused the change.');
      if (e.status === 401) return; // signed out: keep the local copy (the screen shows the marks in red)
      // refused (permissions, validation): show the server's copy again
      try {
        const res = await API.api('GET', `/books/${encodeURIComponent(id)}`);
        serverBooks.current[id] = res.book;
        dispatch({ type: 'SET_BOOK', id, book: res.book });
      } catch (e2) {
        // keep the local copy; the banner already says what happened
      }
    }
  }, [call, markBook]);

  const flushBook = useCallback((id, opts) => {
    const prev = bookQueue.current[id] || Promise.resolve();
    const run = prev.then(() => sendBook(id, opts));
    bookQueue.current[id] = run;
    run.then(() => { if (bookQueue.current[id] === run) delete bookQueue.current[id]; });
    return run;
  }, [sendBook]);
  flushRef.current = flushBook;

  const updateBook = useCallback((offering, fn, by) => {
    const id = bookIdFor(offering);
    dispatch({ type: 'UPDATE_BOOK', id, base: defaultBook(offering), fn, at: nowLocalISO(), by: by || null });
    if (!API.ONLINE) {
      markBook(id, 'saved'); // kept on this device (written a moment later)
      return;
    }
    markBook(id, 'pending');
    clearTimeout(bookTimers.current[id]);
    bookTimers.current[id] = setTimeout(() => flushBook(id), 700);
  }, [flushBook, markBook]);

  // Books with changes the server hasn't confirmed (online), or not yet
  // written to this device (offline).
  const unsavedBookIds = useCallback(() => {
    const { books } = stateRef.current;
    return Object.keys(books).filter((id) => {
      if (!API.ONLINE) return savedBooks.current[id] !== books[id];
      const base = serverBooks.current[id];
      return !base || (base !== books[id] && diffBook(base, books[id]).length > 0);
    });
  }, []);

  // Screens that hold typed marks of their own (the desktop grid) register a
  // function that hands them to the book; flushBooks calls them first.
  const editors = useRef(new Set());
  const registerEditor = useCallback((commitFn) => {
    editors.current.add(commitFn);
    return () => editors.current.delete(commitFn);
  }, []);

  // Save everything now (before signing out): → ids still not saved.
  const flushBooks = useCallback(async (timeoutMs = 10000) => {
    let handed = false;
    editors.current.forEach((fn) => { if (fn()) handed = true; });
    if (handed) await new Promise((r) => setTimeout(r, 50)); // let the store take the handed-over marks
    if (!API.ONLINE) {
      persistOffline();
      return [];
    }
    const ids = unsavedBookIds();
    if (!ids.length) return [];
    ids.forEach((id) => clearTimeout(bookTimers.current[id]));
    await Promise.race([
      Promise.all(ids.map((id) => flushBook(id).catch(() => {}))),
      new Promise((r) => setTimeout(r, timeoutMs)),
    ]);
    // a save that failed set a retry timer: signing out stops it
    return unsavedBookIds();
  }, [flushBook, persistOffline, unsavedBookIds]);

  // ── web only: a browser tab can be refreshed or closed while a save is
  // still waiting (the short delays above). Send it at once when the tab is
  // hidden or left, with keepalive so the browser finishes the request after
  // the page is gone; online, also ask the browser to confirm leaving while
  // the server hasn't confirmed the change. (Leaving can't wait for an
  // answer, so the prompt is what protects a save that then fails.)
  // Phones never run this.
  useEffect(() => {
    // (not before the saved data has loaded, or the demo seed would be saved over it)
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !ready) return undefined;
    const sent = new Map(); // book id → the copy sent from here
    const flushNow = () => {
      const ids = unsavedBookIds();
      if (!ids.length) return false;
      if (!API.ONLINE) {
        persistOffline(); // browser storage is written at once
        return false;
      }
      const { books } = stateRef.current;
      ids.forEach((id) => {
        if (sent.get(id) === books[id]) return; // this exact copy is already on its way
        sent.set(id, books[id]);
        clearTimeout(bookTimers.current[id]);
        flushBook(id, { keepalive: true });
      });
      return true;
    };
    const onBeforeUnload = (e) => {
      if (flushNow()) {
        e.preventDefault();
        e.returnValue = ''; // older browsers need this to show the prompt
      }
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [ready, flushBook, persistOffline, unsavedBookIds]);

  // ── head ──────────────────────────────────────────────────────────────
  const addTeacher = useCallback(async ({ name, email, phone, designation }) => {
    if (API.ONLINE) {
      const res = await call(() => API.api('POST', '/teachers', { name: name.trim(), email: email.trim(), phone: (phone || '').trim(), designation: (designation || '').trim() }));
      dispatch({ type: 'ADD_TEACHER', teacher: res.teacher });
      return { teacher: res.teacher, password: res.initialPassword };
    }
    const base = String(email || name).split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '') || 'teacher';
    const teacher = { id: newId('t'), name: name.trim(), email: email.trim(), phone: (phone || '').trim(), designation: (designation || 'Lecturer').trim(), username: base };
    dispatch({ type: 'ADD_TEACHER', teacher });
    return { teacher, password: 'teacher123' };
  }, [call]);

  const removeTeacher = useCallback(async (id) => {
    if (API.ONLINE) await call(() => API.api('DELETE', `/teachers/${id}`));
    dispatch({ type: 'REMOVE_TEACHER', id });
  }, [call]);

  const setCoordinator = useCallback(async (id) => {
    if (API.ONLINE) await call(() => API.api('PUT', '/settings/coordinator', { teacherId: id }));
    dispatch({ type: 'SET_COORDINATOR', id });
  }, [call]);

  // Head: a teacher's details or "on leave".
  const updateTeacher = useCallback(async (id, patch) => {
    if (API.ONLINE) {
      const res = await call(() => API.api('PATCH', `/teachers/${id}`, patch));
      dispatch({ type: 'UPDATE_TEACHER', teacher: res.teacher });
      return res.teacher;
    }
    dispatch({ type: 'UPDATE_TEACHER', teacher: { id, ...patch } });
    return { id, ...patch };
  }, [call]);

  // KUET: the two teachers of a theory course choose who takes Part 1
  // (term-final Section A) and Part 2 (Section B).
  const setOfferingParts = useCallback(async (offeringId, parts) => {
    if (API.ONLINE) {
      const res = await call(() => API.api('PUT', `/offerings/${encodeURIComponent(offeringId)}/parts`, parts));
      dispatch({ type: 'SAVE_OFFERING', offering: res.offering });
      return res.offering;
    }
    const o = stateRef.current.offerings.find((x) => x.id === offeringId);
    if (o) dispatch({ type: 'SAVE_OFFERING', offering: { ...o, parts } });
    return o;
  }, [call]);

  // Department notices (head / coordinator post; teachers and students read
  // the ones meant for them), online only.
  const postDeptNotice = useCallback(async (notice) => {
    const res = await call(() => API.api('POST', '/dept-notices', notice));
    dispatch({ type: 'DEPT_NOTICES', fn: (list) => [res.notice, ...list] });
    return res.notice;
  }, [call]);

  const pinDeptNotice = useCallback(async (id, pinned) => {
    const res = await call(() => API.api('PATCH', `/dept-notices/${id}`, { pinned }));
    dispatch({ type: 'DEPT_NOTICES', fn: (list) => list.map((n) => (n.id === id ? res.notice : n)) });
  }, [call]);

  const deleteDeptNotice = useCallback(async (id) => {
    await call(() => API.api('DELETE', `/dept-notices/${id}`));
    dispatch({ type: 'DEPT_NOTICES', fn: (list) => list.filter((n) => n.id !== id) });
  }, [call]);

  // OBE and workload targets (head), online only.
  const saveObeTargets = useCallback(async (targets) => {
    const res = await call(() => API.api('PUT', '/admin/targets', targets));
    dispatch({ type: 'OBE_TARGETS', targets: res.targets });
    return res.targets;
  }, [call]);

  // OBE checklist of a course: the head approves the CO-PO mapping, the
  // course's teachers tick the rest. Offline it stays on this device.
  const setChecklistItem = useCallback(async (offeringId, key, done) => {
    if (API.ONLINE) {
      const res = await call(() => API.api('PUT', `/offerings/${encodeURIComponent(offeringId)}/checklist`, { key, done }));
      dispatch({ type: 'SAVE_OFFERING', offering: res.offering });
      if (res.entry) dispatch({ type: 'ACTIVITY', entry: res.entry });
      return res.offering;
    }
    const o = stateRef.current.offerings.find((x) => x.id === offeringId);
    if (!o) return null;
    const next = { ...o, checklist: { ...(o.checklist || {}), [key]: { done, by: 'You', at: new Date().toISOString() } } };
    dispatch({ type: 'SAVE_OFFERING', offering: next });
    return next;
  }, [call]);

  // One line of the portals' activity log (the server names who did it).
  const logActivity = useCallback(async (text) => {
    const res = await call(() => API.api('POST', '/admin/activity', { text }));
    dispatch({ type: 'ACTIVITY', entry: res.entry });
    return res.entry;
  }, [call]);

  // Head and coordinator portals (context/AdminContext.js), online only.
  // The coordinator's working copy: save it, based on `version`. A 409 means
  // someone else saved first; the server's copy is taken and the error is
  // passed on so the portal can say so.
  const saveAdminWorkspace = useCallback(async (payload) => {
    try {
      const res = await call(() => API.api('PUT', '/admin/workspace', payload));
      dispatch({ type: 'ADMIN_WORKSPACE', workspace: res.workspace });
      return res.workspace;
    } catch (e) {
      if (e.status === 409 && e.body && e.body.workspace) dispatch({ type: 'ADMIN_WORKSPACE', workspace: e.body.workspace });
      throw e;
    }
  }, [call]);

  // Head approves: the approved teachers and routine go into the offerings
  // (what teachers and students see) together with the working copy.
  const applyAdminChanges = useCallback(async (payload) => {
    try {
      const res = await call(() => API.api('POST', '/admin/apply', payload));
      dispatch({ type: 'SET_OFFERINGS', offerings: res.offerings });
      dispatch({ type: 'ADMIN_WORKSPACE', workspace: res.workspace });
      return res;
    } catch (e) {
      if (e.status === 409 && e.body && e.body.workspace) dispatch({ type: 'ADMIN_WORKSPACE', workspace: e.body.workspace });
      throw e;
    }
  }, [call]);

  // Coordinator: every change goes (back) to the head as a proposal.
  const saveOffering = useCallback(async (offering) => {
    if (API.ONLINE) {
      const body = {
        code: offering.code, title: offering.title, type: offering.type, courseId: offering.courseId, batchId: offering.batchId,
        session: offering.session, year: offering.year, term: offering.term, teacherIds: offering.teacherIds,
        extraRolls: offering.extraRolls || [], routine: offering.routine || [],
      };
      const res = await call(() => (offering.id ? API.api('PUT', `/offerings/${offering.id}`, body) : API.api('POST', '/offerings', body)));
      dispatch({ type: 'SAVE_OFFERING', offering: res.offering });
      return res.offering.id;
    }
    const saved = { ...offering, id: offering.id || newId('o'), status: 'proposed', headNote: '', proposedAt: nowLocalISO() };
    dispatch({ type: 'SAVE_OFFERING', offering: saved });
    return saved.id;
  }, [call]);

  const deleteOffering = useCallback(async (id) => {
    if (API.ONLINE) await call(() => API.api('DELETE', `/offerings/${id}`));
    dispatch({ type: 'DELETE_OFFERING', id });
  }, [call]);

  // Head: 'approved' or 'changes' (with a note for the coordinator).
  const reviewOffering = useCallback(async (offering, decision, note = '') => {
    if (API.ONLINE) {
      const res = await call(() => API.api('POST', `/offerings/${offering.id}/review`, { decision, note }));
      dispatch({ type: 'SAVE_OFFERING', offering: res.offering });
      if (decision === 'approved') reload().catch(() => {}); // the new course's book may now be visible
      return;
    }
    dispatch({ type: 'SAVE_OFFERING', offering: { ...offering, status: decision, headNote: decision === 'changes' ? note : '', reviewedAt: nowLocalISO() } });
  }, [call, reload]);

  // ── students ──────────────────────────────────────────────────────────
  const submitFeedback = useCallback(async ({ offeringId, teacherId, roll, ratings, comment }) => {
    if (API.ONLINE) await call(() => API.api('POST', '/feedback', { offeringId, teacherId, ratings, comment: (comment || '').trim() }));
    dispatch({
      type: 'ADD_FEEDBACK',
      key: feedbackKey(roll, offeringId, teacherId),
      entry: { id: newId('fb'), offeringId, teacherId, ratings, comment: (comment || '').trim() },
    });
  }, [call]);

  // ── projects ──────────────────────────────────────────────────────────
  const setProjectMarks = useCallback(async (courseId, roll, patch) => {
    const before = ((stateRef.current.projectMarks[courseId] || {})[roll]) || {};
    dispatch({ type: 'SET_PROJECT_MARKS', courseId, roll, patch });
    if (!API.ONLINE) return;
    try {
      await call(() => API.api('PUT', `/projects/${courseId}/marks/${roll}`, { marks: patch }));
    } catch (e) {
      const undo = {};
      Object.keys(patch).forEach((k) => { undo[k] = before[k] == null ? null : before[k]; });
      dispatch({ type: 'SET_PROJECT_MARKS', courseId, roll, patch: undo });
    }
  }, [call]);

  const setProjectGithub = useCallback(async (courseId, teamKey, url) => {
    let github = url ? url.trim() : null;
    if (API.ONLINE) github = (await call(() => API.api('PUT', `/projects/${courseId}/github`, { url: github }))).github;
    dispatch({ type: 'SET_PROJECT_INFO', teamKey, patch: { github } });
  }, [call]);

  // file: from utils/files.js pickDocument()
  const uploadProjectDocument = useCallback(async (courseId, teamKey, kind, file, roll) => {
    const cur = (stateRef.current.projectInfo[teamKey] || { documents: [] }).documents || [];
    let doc;
    if (API.ONLINE) {
      const res = await call(() => API.api('POST', `/projects/${courseId}/documents`, undefined, { form: API.fileForm(file, { kind }), timeout: 120000 }));
      doc = res.document;
    } else {
      // Offline demo: the file stays on this phone; only its details are kept.
      doc = { id: newId('doc'), kind, name: file.name, size: file.size || null, mime: file.mime, uploadedBy: roll, uploadedAt: nowLocalISO().replace('T', ' '), localUri: file.uri || null };
    }
    dispatch({ type: 'SET_PROJECT_INFO', teamKey, patch: { documents: [doc, ...cur] } });
    return doc;
  }, [call]);

  // → a URL to open the document (a short-lived signed link online)
  const documentUrl = useCallback(async (doc) => {
    if (!API.ONLINE) return doc.localUri || null;
    const res = await call(() => API.api('GET', `/projects/documents/${doc.id}/link`));
    return res.url;
  }, [call]);

  const resetDemo = useCallback(async () => {
    if (API.ONLINE) return;
    await removeKeys([STORAGE_KEYS.department, ...(await keysWithPrefix(STORAGE_KEYS.bookPrefix))]);
    savedBooks.current = {};
    DEFAULT_BOOKS.clear();
    dispatch({ type: 'RESET' });
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      ready,
      online: API.ONLINE,
      apiUrl: API.API_URL,
      session,
      syncError,
      syncing: syncing > 0,
      clearSyncError: () => setSyncError(null),
      attendanceFeed,
      liveOfferings: state.offerings.filter(isLive),
      bookFor: (offering) => state.books[bookIdFor(offering)] || defaultBook(offering),
      bookStatusFor: (offering) => bookStatus[bookIdFor(offering)] || null,
      bookStatus, // id → { state, message, at } of every book edited in this session
      rosterFor: (offering) => bookRoster(state.offerings, offering),
      login,
      logout,
      reload,
      call,
      addTeacher,
      updateTeacher,
      removeTeacher,
      setCoordinator,
      saveAdminWorkspace,
      applyAdminChanges,
      setOfferingParts,
      postDeptNotice,
      pinDeptNotice,
      deleteDeptNotice,
      saveObeTargets,
      setChecklistItem,
      logActivity,
      saveOffering,
      deleteOffering,
      reviewOffering,
      updateBook,
      flushBooks,
      registerEditor,
      submitFeedback,
      setProjectMarks,
      setProjectGithub,
      uploadProjectDocument,
      documentUrl,
      resetDemo,
    }),
    [state, bookStatus, ready, session, syncError, syncing, attendanceFeed, login, logout, reload, call, addTeacher, updateTeacher, removeTeacher, setCoordinator, saveAdminWorkspace, applyAdminChanges, setOfferingParts, postDeptNotice, pinDeptNotice, deleteDeptNotice, saveObeTargets, setChecklistItem, logActivity, saveOffering, deleteOffering, reviewOffering, updateBook, flushBooks, registerEditor, submitFeedback, setProjectMarks, setProjectGithub, uploadProjectDocument, documentUrl, resetDemo]
  );

  return <DepartmentContext.Provider value={value}>{children}</DepartmentContext.Provider>;
}

export function useDepartment() {
  const ctx = useContext(DepartmentContext);
  if (!ctx) throw new Error('useDepartment must be used inside <DepartmentProvider>');
  return ctx;
}

// The book of one offering plus its students and a writer bound to it.
// status: where the latest edit of this book is (see bookStatus above).
export function useBook(offering) {
  const { bookFor, bookStatusFor, rosterFor, updateBook } = useDepartment();
  const book = bookFor(offering);
  const roster = rosterFor(offering);
  const update = useCallback((fn, by) => updateBook(offering, fn, by), [updateBook, offering]);
  return { book, roster, update, status: bookStatusFor(offering) };
}

// Sign out and go back to the login screen (online: also ends the session).
// Unsaved marks are sent first; on the web, if some still can't be saved
// (no connection), the teacher is asked before they are dropped.
export function useSignOut(navigation) {
  const { logout, flushBooks } = useDepartment();
  return useCallback(async () => {
    const left = await flushBooks();
    if (left.length && Platform.OS === 'web' && typeof window !== 'undefined' && window.confirm) {
      const n = left.length;
      const ok = window.confirm(`${n} course${n === 1 ? ' has' : 's have'} marks the server hasn't saved yet (no connection). If you log out now they are lost. Log out anyway?`);
      if (!ok) return;
    }
    await logout();
    navigation.replace('Login');
  }, [logout, flushBooks, navigation]);
}
