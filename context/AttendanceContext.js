// AttendanceContext.js — single source of truth for class days, attendance
// sheets, unsent drafts and warning notices.
//
// Each action below corresponds to one backend call (see README):
//   createSession     → POST   /api/offerings/{id}/class-sessions
//   deleteSession     → DELETE /api/class-sessions/{id}          (only if not taken)
//   submitAttendance  → PUT    /api/class-sessions/{id}/attendance
//   sendWarnings      → POST   /api/offerings/{id}/attendance-warnings
// Drafts stay on the phone until submitted, so a dropped connection or an
// accidental back-tap never loses a half-taken roll call.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import { buildSeedSessions } from '../data/attendanceData';
import { getGroupRoster } from '../utils/attendance';
import { nowLocalISO } from '../utils/dates';
import { STORAGE_KEYS, loadJson, removeKeys, saveJson } from '../utils/storage';

const SCHEMA = 1;

const AttendanceContext = createContext(null);

function init() {
  return {
    sessions: buildSeedSessions(getGroupRoster),
    drafts: {}, // sessionId → { roll: 'P' | 'A' | 'L' }
    warnings: [], // { id, offeringId, rolls, sentAt, sentBy }
  };
}

function reducer(state, action) {
  switch (action.type) {
    case 'HYDRATE':
      return { ...state, ...action.state };
    case 'RESET':
      return init();

    case 'CREATE_SESSION':
      return { ...state, sessions: [...state.sessions, action.session] };

    case 'DELETE_SESSION': {
      const drafts = { ...state.drafts };
      delete drafts[action.id];
      return { ...state, sessions: state.sessions.filter((s) => s.id !== action.id), drafts };
    }

    case 'SAVE_DRAFT':
      return { ...state, drafts: { ...state.drafts, [action.id]: action.records } };

    case 'DISCARD_DRAFT': {
      const drafts = { ...state.drafts };
      delete drafts[action.id];
      return { ...state, drafts };
    }

    case 'SUBMIT': {
      const drafts = { ...state.drafts };
      delete drafts[action.id];
      return {
        ...state,
        drafts,
        sessions: state.sessions.map((s) => {
          if (s.id !== action.id) return s;
          const firstTime = !s.records;
          return {
            ...s,
            records: action.records,
            takenBy: firstTime ? action.teacherId : s.takenBy,
            takenAt: firstTime ? action.at : s.takenAt,
            editedBy: firstTime ? s.editedBy : action.teacherId,
            editedAt: firstTime ? s.editedAt : action.at,
          };
        }),
      };
    }

    case 'SEND_WARNINGS':
      return { ...state, warnings: [...state.warnings, action.warning] };

    default:
      return state;
  }
}

let idCounter = 0;
const newId = (prefix) => {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
};

export function AttendanceProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, init);
  const [ready, setReady] = useState(false);

  // Class days and sheets are kept on the device until the API exists.
  useEffect(() => {
    let alive = true;
    loadJson(STORAGE_KEYS.attendance).then((saved) => {
      if (!alive) return;
      if (saved && saved.schema === SCHEMA && saved.state) dispatch({ type: 'HYDRATE', state: saved.state });
      setReady(true);
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(() => saveJson(STORAGE_KEYS.attendance, { schema: SCHEMA, state }), 600);
    return () => clearTimeout(t);
  }, [state, ready]);

  const resetAttendance = useCallback(async () => {
    await removeKeys([STORAGE_KEYS.attendance]);
    dispatch({ type: 'RESET' });
  }, []);

  const createSession = useCallback(({ offeringId, group, date, period, length, weight, topic, teacherId }) => {
    const session = {
      id: newId('cs'),
      offeringId,
      group, // 'A' | 'B' for theory, 'A1' | 'A2' | 'B1' | 'B2' for labs
      date,
      period,
      length,
      weight,
      topic: topic || '',
      records: null,
      createdBy: teacherId,
      createdAt: nowLocalISO(),
      takenBy: null,
      takenAt: null,
    };
    dispatch({ type: 'CREATE_SESSION', session });
    return session.id;
  }, []);

  const deleteSession = useCallback((id) => dispatch({ type: 'DELETE_SESSION', id }), []);
  const saveDraft = useCallback((id, records) => dispatch({ type: 'SAVE_DRAFT', id, records }), []);
  const discardDraft = useCallback((id) => dispatch({ type: 'DISCARD_DRAFT', id }), []);
  const submitAttendance = useCallback(
    (id, records, teacherId) => dispatch({ type: 'SUBMIT', id, records, teacherId, at: nowLocalISO() }),
    []
  );
  const sendWarnings = useCallback((offeringId, rolls, teacherId) => {
    dispatch({
      type: 'SEND_WARNINGS',
      warning: { id: newId('w'), offeringId, rolls, sentAt: nowLocalISO(), sentBy: teacherId },
    });
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      ready,
      resetAttendance,
      sessionsFor: (offeringId) => state.sessions.filter((s) => s.offeringId === offeringId),
      createSession,
      deleteSession,
      saveDraft,
      discardDraft,
      submitAttendance,
      sendWarnings,
    }),
    [state, ready, resetAttendance, createSession, deleteSession, saveDraft, discardDraft, submitAttendance, sendWarnings]
  );

  return <AttendanceContext.Provider value={value}>{children}</AttendanceContext.Provider>;
}

export function useAttendance() {
  const ctx = useContext(AttendanceContext);
  if (!ctx) throw new Error('useAttendance must be used inside <AttendanceProvider>');
  return ctx;
}

// The signed-in faculty member, provided by TeacherPortal.
export const TeacherContext = createContext(null);
export const useTeacher = () => useContext(TeacherContext);
