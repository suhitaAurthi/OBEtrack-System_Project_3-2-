// AttendanceContext.js — single source of truth for class days, attendance
// sheets, unsent drafts and warning notices.
//
// Each action below corresponds to one backend call (README → Backend):
//   createSession     → POST   /api/offerings/{id}/class-sessions
//   deleteSession     → DELETE /api/class-sessions/{id}          (only if not taken)
//   submitAttendance  → PUT    /api/class-sessions/{id}/attendance
//   sendWarnings      → POST   /api/offerings/{id}/attendance-warnings
// Drafts stay on the phone until submitted (in both modes), so a dropped
// connection or an accidental back-tap never loses a half-taken roll call.
//
// Automatic alerts: after a sheet is submitted, students whose attendance
// falls below 65% / 60% get a warning by themselves (utils/alerts.js offline;
// the server does it online and also sends a push notification).

import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { buildSeedSessions, offeringById } from '../data/attendanceData';
import { getGroupRoster } from '../utils/attendance';
import { nowLocalISO } from '../utils/dates';
import { STORAGE_KEYS, loadJson, removeKeys, saveJson } from '../utils/storage';
import { runAlerts } from '../utils/alerts';
import { ONLINE, api } from '../utils/api';
import { useDepartment } from './DepartmentContext';

const SCHEMA = 2;

const AttendanceContext = createContext(null);

function init() {
  return {
    sessions: ONLINE ? [] : buildSeedSessions(getGroupRoster),
    drafts: {}, // sessionId → { roll: 'P' | 'A' | 'L' }
    warnings: [], // { id, offeringId, rolls, sentAt, sentBy, auto?, level? }
    alertLevels: {}, // offline only: offeringId → { roll: 'ok' | 'warn' | 'risk' }
  };
}

let idCounter = 0;
const newId = (prefix) => {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
};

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

    case 'REPLACE_SESSION':
      return { ...state, sessions: state.sessions.map((s) => (s.id === action.session.id ? action.session : s)) };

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
      const sessions = state.sessions.map((s) => {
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
      });
      if (!action.autoAlerts) return { ...state, drafts, sessions };
      // Offline: run the automatic alerts here (online the server does).
      const ses = sessions.find((s) => s.id === action.id);
      const offering = ses && offeringById(ses.offeringId);
      if (!offering) return { ...state, drafts, sessions };
      const { warnings, levels } = runAlerts(offering, sessions, state.alertLevels[offering.id]);
      return {
        ...state,
        drafts,
        sessions,
        alertLevels: { ...state.alertLevels, [offering.id]: levels },
        warnings: [
          ...state.warnings,
          ...warnings.map((w, i) => ({ id: `auto-${action.at}-${i}-${offering.id}`, offeringId: offering.id, rolls: w.rolls, sentAt: action.at, sentBy: null, auto: true, level: w.level })),
        ],
      };
    }

    case 'SET_WARNINGS':
      return { ...state, warnings: [...state.warnings.filter((w) => w.offeringId !== action.offeringId), ...action.warnings] };

    case 'SEND_WARNINGS':
      return { ...state, warnings: [...state.warnings, action.warning] };

    default:
      return state;
  }
}

export function AttendanceProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, init);
  const [ready, setReady] = useState(false);
  const dept = useDepartment();
  const { attendanceFeed, call } = dept;
  const stateRef = useRef(state);
  stateRef.current = state;

  // Online: class days and warnings arrive with the department bootstrap.
  useEffect(() => {
    if (!ONLINE || !attendanceFeed.rev) return;
    dispatch({ type: 'HYDRATE', state: { sessions: attendanceFeed.sessions, warnings: attendanceFeed.warnings } });
  }, [attendanceFeed]);

  // Saved on the device: everything offline; only unsent drafts online.
  useEffect(() => {
    let alive = true;
    loadJson(STORAGE_KEYS.attendance).then((saved) => {
      if (!alive) return;
      if (saved && saved.schema === SCHEMA && saved.state) {
        dispatch({ type: 'HYDRATE', state: ONLINE ? { drafts: saved.state.drafts || {} } : saved.state });
      }
      setReady(true);
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(() => saveJson(STORAGE_KEYS.attendance, { schema: SCHEMA, state: ONLINE ? { drafts: state.drafts } : state }), 600);
    return () => clearTimeout(t);
  }, [state, ready]);

  const resetAttendance = useCallback(async () => {
    if (ONLINE) return;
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
    // Shown at once; online it's saved in the background (and removed again
    // with an explanation if the server refuses it).
    dispatch({ type: 'CREATE_SESSION', session });
    if (ONLINE) {
      call(() => api('POST', `/offerings/${offeringId}/class-sessions`, { id: session.id, group, date, period, length, weight, topic: topic || '' })).catch(() => {
        dispatch({ type: 'DELETE_SESSION', id: session.id });
      });
    }
    return session.id;
  }, [call]);

  const deleteSession = useCallback(async (id) => {
    if (ONLINE) await call(() => api('DELETE', `/class-sessions/${id}`));
    dispatch({ type: 'DELETE_SESSION', id });
  }, [call]);

  const saveDraft = useCallback((id, records) => dispatch({ type: 'SAVE_DRAFT', id, records }), []);
  const discardDraft = useCallback((id) => dispatch({ type: 'DISCARD_DRAFT', id }), []);

  const submitAttendance = useCallback((id, records, teacherId) => {
    const at = nowLocalISO();
    const before = stateRef.current.sessions.find((s) => s.id === id);
    dispatch({ type: 'SUBMIT', id, records, teacherId, at, autoAlerts: !ONLINE });
    if (!ONLINE) return Promise.resolve();
    return call(() => api('PUT', `/class-sessions/${id}/attendance`, { records, at }))
      .then((res) => {
        dispatch({ type: 'REPLACE_SESSION', session: res.session });
        dispatch({ type: 'SET_WARNINGS', offeringId: res.session.offeringId, warnings: res.warnings || [] });
        return res;
      })
      .catch((e) => {
        // Not saved: put the sheet back as a draft so nothing is lost.
        if (before) dispatch({ type: 'REPLACE_SESSION', session: before });
        dispatch({ type: 'SAVE_DRAFT', id, records });
        throw e;
      });
  }, [call]);

  const sendWarnings = useCallback(async (offeringId, rolls, teacherId) => {
    if (ONLINE) {
      const res = await call(() => api('POST', `/offerings/${offeringId}/attendance-warnings`, { rolls }));
      dispatch({ type: 'SEND_WARNINGS', warning: res.warning });
      return;
    }
    dispatch({
      type: 'SEND_WARNINGS',
      warning: { id: newId('w'), offeringId, rolls, sentAt: nowLocalISO(), sentBy: teacherId },
    });
  }, [call]);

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
