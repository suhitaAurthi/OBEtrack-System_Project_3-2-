// DepartmentContext.js — the department's shared data: teachers, the
// coordinator, course offerings (with the head's approval), course books
// (marks + CO/PO mapping), student feedback and project marks.
//
// Each action below is one backend call later (see README → "Department
// backend"). Until then everything is kept on the device (utils/storage.js).
//
//   addTeacher / removeTeacher / setCoordinator   head only
//   saveOffering / deleteOffering                 coordinator → goes to the head
//   reviewOffering                                head: approve or ask for edits
//   updateBook                                    course teachers
//   submitFeedback                                students (anonymous)
//   setProjectMarks                               project supervisors

import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  SEED_COORDINATOR_ID,
  SEED_FACULTY,
  SEED_OFFERINGS,
  isLive,
  setFaculty,
  setOfferings,
} from '../data/attendanceData';
import { clearRosterCache, getRoster } from '../utils/attendance';
import { bookIdFor, newBook, seedDemoBooks } from '../utils/obeBook';
import { feedbackKey, seedFeedback } from '../utils/feedback';
import { seedProjectMarks } from '../utils/projects';
import { STORAGE_KEYS, keysWithPrefix, loadJson, loadMany, removeKeys, saveJson, saveMany } from '../utils/storage';
import { nowLocalISO } from '../utils/dates';

const SCHEMA = 1;
const DepartmentContext = createContext(null);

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
  };
}

function reducer(state, action) {
  switch (action.type) {
    case 'HYDRATE':
      return { ...state, ...action.state };
    case 'RESET':
      return seedState();

    case 'ADD_TEACHER':
      return { ...state, faculty: [...state.faculty, action.teacher] };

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
        offerings,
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
  const [state, dispatch] = useReducer(reducer, undefined, seedState);
  const [ready, setReady] = useState(false);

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

  // Stored as one small record (teachers, offerings, feedback, project
  // marks) plus one record per course book; only changed books are written.
  const savedBooks = useRef({});
  useEffect(() => {
    let alive = true;
    (async () => {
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
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(() => {
      const { books, ...rest } = state;
      const changed = {};
      Object.keys(books).forEach((id) => {
        if (savedBooks.current[id] !== books[id]) changed[STORAGE_KEYS.bookPrefix + id] = books[id];
      });
      saveMany(changed).then((ok) => { if (ok) Object.keys(books).forEach((id) => { savedBooks.current[id] = books[id]; }); });
      saveJson(STORAGE_KEYS.department, { schema: SCHEMA, state: rest, bookIds: Object.keys(books) });
    }, 600);
    return () => clearTimeout(t);
  }, [state, ready]);

  const addTeacher = useCallback(({ name, email, phone, designation }) => {
    const base = String(email || name).split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '') || 'teacher';
    const teacher = { id: newId('t'), name: name.trim(), email: email.trim(), phone: (phone || '').trim(), designation: (designation || 'Lecturer').trim(), username: base };
    dispatch({ type: 'ADD_TEACHER', teacher });
    return teacher;
  }, []);
  const removeTeacher = useCallback((id) => dispatch({ type: 'REMOVE_TEACHER', id }), []);
  const setCoordinator = useCallback((id) => dispatch({ type: 'SET_COORDINATOR', id }), []);

  // Coordinator: every change goes (back) to the head as a proposal.
  const saveOffering = useCallback((offering) => {
    const saved = { ...offering, id: offering.id || newId('o'), status: 'proposed', headNote: '', proposedAt: nowLocalISO() };
    dispatch({ type: 'SAVE_OFFERING', offering: saved });
    return saved.id;
  }, []);
  const deleteOffering = useCallback((id) => dispatch({ type: 'DELETE_OFFERING', id }), []);
  // Head: 'approved' or 'changes' (with a note for the coordinator).
  const reviewOffering = useCallback((offering, decision, note = '') => {
    dispatch({ type: 'SAVE_OFFERING', offering: { ...offering, status: decision, headNote: decision === 'changes' ? note : '', reviewedAt: nowLocalISO() } });
  }, []);

  const updateBook = useCallback((offering, fn, by) => {
    dispatch({ type: 'UPDATE_BOOK', id: bookIdFor(offering), base: defaultBook(offering), fn, at: nowLocalISO(), by: by || null });
  }, []);

  const submitFeedback = useCallback(({ offeringId, teacherId, roll, ratings, comment }) => {
    dispatch({
      type: 'ADD_FEEDBACK',
      key: feedbackKey(roll, offeringId, teacherId),
      entry: { id: newId('fb'), offeringId, teacherId, ratings, comment: (comment || '').trim() },
    });
  }, []);

  const setProjectMarks = useCallback((courseId, roll, patch) => dispatch({ type: 'SET_PROJECT_MARKS', courseId, roll, patch }), []);

  const resetDemo = useCallback(async () => {
    await removeKeys([STORAGE_KEYS.department, ...(await keysWithPrefix(STORAGE_KEYS.bookPrefix))]);
    savedBooks.current = {};
    DEFAULT_BOOKS.clear();
    dispatch({ type: 'RESET' });
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      ready,
      liveOfferings: state.offerings.filter(isLive),
      bookFor: (offering) => state.books[bookIdFor(offering)] || defaultBook(offering),
      rosterFor: (offering) => bookRoster(state.offerings, offering),
      addTeacher,
      removeTeacher,
      setCoordinator,
      saveOffering,
      deleteOffering,
      reviewOffering,
      updateBook,
      submitFeedback,
      setProjectMarks,
      resetDemo,
    }),
    [state, ready, addTeacher, removeTeacher, setCoordinator, saveOffering, deleteOffering, reviewOffering, updateBook, submitFeedback, setProjectMarks, resetDemo]
  );

  return <DepartmentContext.Provider value={value}>{children}</DepartmentContext.Provider>;
}

export function useDepartment() {
  const ctx = useContext(DepartmentContext);
  if (!ctx) throw new Error('useDepartment must be used inside <DepartmentProvider>');
  return ctx;
}

// The book of one offering plus its students and a writer bound to it.
export function useBook(offering) {
  const { bookFor, rosterFor, updateBook } = useDepartment();
  const book = bookFor(offering);
  const roster = rosterFor(offering);
  const update = useCallback((fn, by) => updateBook(offering, fn, by), [updateBook, offering]);
  return { book, roster, update };
}
