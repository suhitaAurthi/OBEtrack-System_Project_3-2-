// AdminContext.js
// Two layers:
//  - StoreProvider (at the app root) holds all department data, so it
//    survives logging out of one portal and into another.
//  - PortalProvider (one per portal) decides what that person sees and
//    can do:
//      head:        sees the approved (live) data, adds/removes teachers,
//                   approves or sends back the coordinator's changes,
//                   and leaves suggestions. Does not edit assignments,
//                   duties or routines directly.
//      coordinator: edits a working copy (draft) of course assignments,
//                   duties and routines, then sends the changes to the
//                   head for approval.
// Every action is written to the activity log with who did it.
// When the Laravel API is ready, each action becomes an API call.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  YEARS,
  DEPARTMENT,
  INITIAL_TEACHERS,
  INITIAL_COURSES,
  INITIAL_DUTIES,
  INITIAL_NOTICES,
  DEFAULT_SETTINGS,
  DUTY_TYPES,
  initialChecklist,
} from '../data/mockData';
import {
  generateRoutines,
  findClashes,
  runningCourses,
  teacherLoad,
  newSlotId,
  clashesForCandidate,
  PERIODS,
} from '../data/routineUtils';
import { computeChanges, applyChange, targetOf, sameTarget, changeTouchesCell } from '../data/changes';

const StoreContext = createContext(null);
const AdminContext = createContext(null);

let idCounter = 0;
const uid = (prefix) => `${prefix}_${Date.now().toString(36)}${idCounter++}`;
const EMPTY = { A: [], B: [] };

// Course details without teachers; teachers come from live or draft.
const COURSE_META = INITIAL_COURSES.map(({ assign, ...meta }) => meta);
const metaById = Object.fromEntries(COURSE_META.map((c) => [c.id, c]));
const withAssign = (assign) => COURSE_META.map((c) => ({ ...c, assign: assign[c.id] || EMPTY }));

export function timeAgo(iso) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.round(hrs / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

const ago = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();

// Demo starting point: an approved routine with one double booking, and a
// coordinator who has already proposed a few fixes.
function seed() {
  const { routines } = generateRoutines(INITIAL_COURSES, YEARS);
  const y1 = routines[1].A.filter((s) => s.courseId === 'c103');
  const y4 = routines[4].B.find((s) => s.courseId === 'c403');
  if (y4) {
    const target = y1.find((s) => !routines[4].B.some((o) => o.day === s.day && o.period === s.period));
    if (target) {
      y4.day = target.day;
      y4.period = target.period;
    }
  }
  const live = {
    assign: Object.fromEntries(INITIAL_COURSES.map((c) => [c.id, c.assign])),
    routines,
    duties: INITIAL_DUTIES,
  };

  let draft = live;
  const submitted = {};

  // 1. Coordinator staffed CSE 3111 (sent to the head).
  draft = applyChange(draft, { type: 'course', courseId: 'c303' }, { A: ['t12'], B: ['t10'] });
  submitted['course:c303'] = ago(40);

  // 2. Coordinator moved the double-booked class (sent to the head).
  if (y4) {
    const byId = Object.fromEntries(withAssign(draft.assign).map((c) => [c.id, c]));
    const free = PERIODS.filter((p) => p.key !== 'LAB').find((p) =>
      !clashesForCandidate({ ...y4, period: p.key, year: 4, section: 'B' }, draft.routines, byId, y4.id).length
    );
    if (free) {
      const change = { type: 'slot', year: 4, section: 'B', slotId: y4.id };
      draft = applyChange(draft, change, { ...y4, period: free.key });
      submitted[`slot:4:B:${y4.id}`] = ago(35);
    }
  }

  // 3. Not sent yet: Network Lab in-charge.
  const d13 = INITIAL_DUTIES.find((d) => d.id === 'd13');
  if (d13) draft = applyChange(draft, { type: 'duty', dutyId: 'd13' }, { ...d13, teacherId: 't10' });

  const suggestions = [
    {
      id: 'sg1',
      kind: 'suggestion',
      target: { type: 'course', courseId: 'c103' },
      text: 'Section B still has no teacher. Could Md. Imran Hossain take it?',
      status: 'open',
      at: ago(90),
    },
  ];

  return { live, draft, submitted, suggestions };
}

export function StoreProvider({ children }) {
  const [initial] = useState(seed);
  const [teachers, setTeachers] = useState(INITIAL_TEACHERS);
  const [live, setLive] = useState(initial.live);
  const [draft, setDraft] = useState(initial.draft);
  const [submitted, setSubmitted] = useState(initial.submitted);
  const [suggestions, setSuggestions] = useState(initial.suggestions);
  const [checklist, setChecklist] = useState(() => initialChecklist(runningCourses(INITIAL_COURSES, YEARS)));
  const [notices, setNotices] = useState(INITIAL_NOTICES);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [activity, setActivity] = useState([
    { id: 'a0', actor: 'Coordinator', text: 'Sent 2 changes to the head for approval', at: ago(35) },
    { id: 'a1', actor: 'Head', text: 'Posted notice "CO-PO mappings due" to All teachers', at: ago(60 * 26) },
    { id: 'a2', actor: 'Head', text: 'Approved Prof. Dr. Anwar Hossain for CSE 4101 (Sections A and B)', at: ago(60 * 50) },
  ]);

  const log = useCallback((actor, text) => {
    setActivity((prev) => [{ id: uid('a'), actor, text, at: new Date().toISOString() }, ...prev].slice(0, 300));
  }, []);

  // Forget "sent" marks for changes that no longer exist.
  useEffect(() => {
    const keys = new Set(computeChanges(live, draft).map((c) => c.key));
    setSubmitted((prev) => {
      const stale = Object.keys(prev).filter((k) => !keys.has(k));
      if (!stale.length) return prev;
      const next = { ...prev };
      stale.forEach((k) => delete next[k]);
      return next;
    });
  }, [live, draft]);

  const value = {
    teachers, setTeachers, live, setLive, draft, setDraft, submitted, setSubmitted,
    suggestions, setSuggestions, checklist, setChecklist, notices, setNotices,
    settings, setSettings, activity, log,
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside a StoreProvider');
  return ctx;
}

export function PortalProvider({ role, onLogout, children }) {
  const st = useStore();
  const actor = role === 'head' ? 'Head' : 'Coordinator';
  const src = role === 'coordinator' ? st.draft : st.live;

  const teachersById = useMemo(() => Object.fromEntries(st.teachers.map((t) => [t.id, t])), [st.teachers]);
  const courses = useMemo(() => withAssign(src.assign), [src.assign]);
  const coursesById = useMemo(() => Object.fromEntries(courses.map((c) => [c.id, c])), [courses]);
  const running = useMemo(() => runningCourses(courses, YEARS), [courses]);
  const routines = src.routines;
  const duties = src.duties;
  const clashes = useMemo(() => findClashes(routines, coursesById), [routines, coursesById]);
  const loads = useMemo(() => {
    const out = {};
    st.teachers.forEach((t) => (out[t.id] = teacherLoad(t.id, running)));
    return out;
  }, [st.teachers, running]);

  // Clashes the coordinator's working copy would have if everything were approved.
  const draftClashIds = useMemo(() => {
    const byId = Object.fromEntries(withAssign(st.draft.assign).map((c) => [c.id, c]));
    return new Set(findClashes(st.draft.routines, byId).flatMap((c) => c.slots.map((x) => x.id)));
  }, [st.draft]);

  const changes = useMemo(
    () => computeChanges(st.live, st.draft).map((c) => ({ ...c, submitted: !!st.submitted[c.key], sentAt: st.submitted[c.key] })),
    [st.live, st.draft, st.submitted]
  );
  const pending = useMemo(() => changes.filter((c) => c.submitted), [changes]);
  const unsent = useMemo(() => changes.filter((c) => !c.submitted), [changes]);

  // What each side sees as "in progress" for an item.
  // A routine change counts for both the cell it leaves and the cell it moves to.
  const changesFor = (target) =>
    (role === 'head' ? pending : changes).filter((c) =>
      target?.type === 'slot'
        ? changeTouchesCell(c, target.year, target.section, target.day, target.period)
        : sameTarget(targetOf(c), target)
    );
  const openSuggestions = st.suggestions.filter((s) => s.status === 'open');
  const suggestionsFor = (target) => openSuggestions.filter((s) => sameTarget(s.target, target));

  const headTeacher = teachersById[DEPARTMENT.headId];
  const coordDuty = st.live.duties.find((d) => d.type === 'routine' && d.teacherId);
  const coordinatorTeacher = coordDuty ? teachersById[coordDuty.teacherId] : null;
  const me = role === 'head' ? headTeacher : coordinatorTeacher;

  const log = (text) => st.log(actor, text);
  const nameOf = (id) => teachersById[id]?.name || 'Unknown teacher';
  const codeOf = (id) => metaById[id]?.code || 'a course';
  const sectionsText = (secs) => (secs.length === 2 ? 'Sections A and B' : `Section ${secs[0]}`);
  const dutyLabel = (d) => DUTY_TYPES.find((x) => x.key === d?.type)?.label;

  // ---------- teachers (head) ----------
  const addTeacher = ({ name, email, phone, designation }) => {
    const t = { id: uid('t'), name: name.trim(), email: email.trim(), phone: (phone || '').trim(), designation, status: 'active' };
    st.setTeachers((prev) => [...prev, t]);
    log(`Added teacher ${t.name}`);
    return t.id;
  };

  const updateTeacher = (id, patch) => {
    st.setTeachers((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    if (patch.status) log(`Marked ${nameOf(id)} as ${patch.status === 'leave' ? 'on leave' : 'active'}`);
    else log(`Updated details of ${patch.name || nameOf(id)}`);
  };

  const removeTeacher = (id) => {
    const name = nameOf(id);
    const strip = (data) => ({
      ...data,
      assign: Object.fromEntries(
        Object.entries(data.assign).map(([cid, a]) => [cid, { A: a.A.filter((x) => x !== id), B: a.B.filter((x) => x !== id) }])
      ),
      duties: data.duties.map((d) => (d.teacherId === id ? { ...d, teacherId: null } : d)),
    });
    st.setTeachers((prev) => prev.filter((t) => t.id !== id));
    st.setLive(strip);
    st.setDraft(strip);
    log(`Removed teacher ${name}; their courses and duties are now unassigned`);
  };

  // ---------- coordinator edits (draft) ----------
  const setCourseAssign = (courseId, assign) => {
    st.setDraft((d) => applyChange(d, { type: 'course', courseId }, assign));
    const describe = (sec) => (assign[sec].length ? assign[sec].map(nameOf).join(', ') : 'nobody');
    log(`Changed ${codeOf(courseId)} teachers: Section A ${describe('A')}, Section B ${describe('B')}`);
  };

  const assignTeacherToCourse = (teacherId, courseId, sections) => {
    st.setDraft((d) => {
      const cur = d.assign[courseId] || EMPTY;
      const next = {};
      ['A', 'B'].forEach((s) => {
        const without = cur[s].filter((x) => x !== teacherId);
        next[s] = sections.includes(s) ? [...without, teacherId] : without;
      });
      return applyChange(d, { type: 'course', courseId }, next);
    });
    log(sections.length ? `Assigned ${nameOf(teacherId)} to ${codeOf(courseId)} (${sectionsText(sections)})` : `Removed ${nameOf(teacherId)} from ${codeOf(courseId)}`);
  };

  const addDuty = ({ type, scope, teacherId }) => {
    if (type === 'routine') return;
    const duty = { id: uid('d'), type, scope, teacherId: teacherId || null };
    st.setDraft((d) => ({ ...d, duties: [...d.duties, duty] }));
    log(`Created duty ${dutyLabel(duty)} (${scope})${teacherId ? ` for ${nameOf(teacherId)}` : ''}`);
  };

  // Who the coordinator is is the head's call, not the coordinator's.
  const isCoordinatorDuty = (dutyId) => st.draft.duties.find((d) => d.id === dutyId)?.type === 'routine';

  const setDutyTeacher = (dutyId, teacherId) => {
    if (isCoordinatorDuty(dutyId)) return;
    const duty = st.draft.duties.find((d) => d.id === dutyId);
    st.setDraft((d) => ({ ...d, duties: d.duties.map((x) => (x.id === dutyId ? { ...x, teacherId } : x)) }));
    log(teacherId ? `Gave ${nameOf(teacherId)} the duty ${dutyLabel(duty)} (${duty?.scope})` : `Cleared ${dutyLabel(duty)} (${duty?.scope})`);
  };

  const removeDuty = (dutyId) => {
    if (isCoordinatorDuty(dutyId)) return;
    const duty = st.draft.duties.find((d) => d.id === dutyId);
    st.setDraft((d) => ({ ...d, duties: d.duties.filter((x) => x.id !== dutyId) }));
    log(`Deleted duty ${dutyLabel(duty)} (${duty?.scope})`);
  };

  const saveSlot = (year, section, slot) => {
    const full = { ...slot, id: slot.id || newSlotId() };
    st.setDraft((d) => applyChange(d, { type: 'slot', year, section, slotId: full.id }, full));
    log(`Routine: ${codeOf(slot.courseId)} set for Year ${year} Section ${section}, ${slot.day} ${slot.period}`);
  };

  const removeSlot = (year, section, slotId) => {
    st.setDraft((d) => applyChange(d, { type: 'slot', year, section, slotId }, null));
    log(`Routine: cleared a class for Year ${year} Section ${section}`);
  };

  const redraftRoutine = (year) => {
    const { routines: drafted, unplaced } = generateRoutines(withAssign(st.draft.assign), YEARS, { onlyYear: year, keep: st.draft.routines });
    st.setDraft((d) => ({ ...d, routines: { ...d.routines, [year]: drafted[year] } }));
    log(`Redrafted Year ${year} routine automatically`);
    return unplaced;
  };

  const sendForApproval = (list = unsent) => {
    if (!list.length) return;
    const at = new Date().toISOString();
    st.setSubmitted((prev) => {
      const next = { ...prev };
      list.forEach((c) => (next[c.key] = at));
      return next;
    });
    log(`Sent ${list.length} change${list.length > 1 ? 's' : ''} to the head for approval`);
  };

  const discardChange = (change) => {
    st.setDraft((d) => applyChange(d, change, change.before));
    st.setSubmitted((prev) => {
      const next = { ...prev };
      delete next[change.key];
      return next;
    });
    log('Discarded a change and went back to the approved version');
  };

  const resolveSuggestion = (id) => {
    st.setSuggestions((prev) => prev.map((s) => (s.id === id ? { ...s, status: 'done', doneAt: new Date().toISOString() } : s)));
    log('Marked a note from the head as done');
  };

  // ---------- head reviews ----------
  const approveChanges = (list) => {
    if (!list.length) return;
    st.setLive((l) => list.reduce((acc, c) => applyChange(acc, c, c.after), l));
    st.setSubmitted((prev) => {
      const next = { ...prev };
      list.forEach((c) => delete next[c.key]);
      return next;
    });
    log(`Approved ${list.length} change${list.length > 1 ? 's' : ''} from the coordinator`);
  };

  const sendBackChanges = (list, note) => {
    if (!list.length) return;
    st.setDraft((d) => list.reduce((acc, c) => applyChange(acc, c, c.before), d));
    st.setSubmitted((prev) => {
      const next = { ...prev };
      list.forEach((c) => delete next[c.key]);
      return next;
    });
    const at = new Date().toISOString();
    st.setSuggestions((prev) => [
      ...list.map((c) => ({ id: uid('sg'), kind: 'returned', target: targetOf(c), text: note?.trim() || 'Not approved. Please take another look.', status: 'open', at })),
      ...prev,
    ]);
    log(`Sent back ${list.length} change${list.length > 1 ? 's' : ''} to the coordinator`);
  };

  // Head picks the course and routine coordinator. Applies to the approved
  // data and the coordinator's working copy at once; no approval step.
  const setCoordinator = (teacherId) => {
    const apply = (data) => {
      const existing = data.duties.find((d) => d.type === 'routine');
      if (existing) return { ...data, duties: data.duties.map((d) => (d.id === existing.id ? { ...d, teacherId } : d)) };
      return { ...data, duties: [...data.duties, { id: 'd_coordinator', type: 'routine', scope: 'Department', teacherId }] };
    };
    st.setLive(apply);
    st.setDraft(apply);
    log(teacherId ? `Made ${nameOf(teacherId)} the course and routine coordinator` : 'Left the coordinator post vacant');
  };

  const suggest = (target, text) => {
    st.setSuggestions((prev) => [{ id: uid('sg'), kind: 'suggestion', target, text: text.trim(), status: 'open', at: new Date().toISOString() }, ...prev]);
    log('Sent a suggestion to the coordinator');
  };

  const withdrawSuggestion = (id) => {
    st.setSuggestions((prev) => prev.filter((s) => s.id !== id));
    log('Withdrew a suggestion');
  };

  // ---------- OBE, settings, notices (head) ----------
  const toggleChecklist = (courseId, key) => {
    const nextValue = !st.checklist[courseId]?.[key];
    st.setChecklist((prev) => ({ ...prev, [courseId]: { ...prev[courseId], [key]: nextValue } }));
    if (key === 'mapping') log(`${nextValue ? 'Approved' : 'Withdrew approval of'} CO-PO mapping for ${codeOf(courseId)}`);
  };

  const updateSettings = (patch) => {
    st.setSettings((prev) => ({ ...prev, ...patch }));
    log('Updated OBE and workload targets');
  };

  const addNotice = ({ title, body, audience, pinned }) => {
    const n = { id: uid('n'), title: title.trim(), body: body.trim(), audience, pinned: !!pinned, date: new Date().toISOString().slice(0, 10) };
    st.setNotices((prev) => [n, ...prev]);
    log(`Posted notice "${n.title}" to ${audience}`);
  };

  const removeNotice = (id) => {
    const n = st.notices.find((x) => x.id === id);
    st.setNotices((prev) => prev.filter((x) => x.id !== id));
    log(`Deleted notice "${n?.title}"`);
  };

  const togglePin = (id) => st.setNotices((prev) => prev.map((x) => (x.id === id ? { ...x, pinned: !x.pinned } : x)));

  const remindCourseTeachers = (courseId, missing) => {
    const course = coursesById[courseId];
    const ids = [...new Set([...course.assign.A, ...course.assign.B])];
    addNotice({
      title: `${course.code}: OBE items pending`,
      body: `Please complete: ${missing.join('; ')}.`,
      audience: ids.map(nameOf).join(', ') || 'course teachers',
    });
  };

  const value = {
    role, actor, me, headTeacher, coordinatorTeacher,
    years: YEARS,
    teachers: st.teachers, teachersById, addTeacher, updateTeacher, removeTeacher, loads,
    courses, coursesById, running, setCourseAssign, assignTeacherToCourse,
    duties, addDuty, setDutyTeacher, removeDuty, setCoordinator,
    routines, clashes, saveSlot, removeSlot, redraftRoutine,
    liveRoutines: st.live.routines,
    draftClashIds,
    changes, pending, unsent, changesFor, sendForApproval, discardChange, approveChanges, sendBackChanges,
    suggestions: st.suggestions, openSuggestions, suggestionsFor, suggest, resolveSuggestion, withdrawSuggestion,
    checklist: st.checklist, toggleChecklist, settings: st.settings, updateSettings,
    notices: st.notices, addNotice, removeNotice, togglePin, remindCourseTeachers,
    activity: st.activity,
    logout: onLogout || (() => {}),
  };

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

// Kept for older imports: an AdminProvider is the head's portal.
export function AdminProvider({ children, onLogout }) {
  return (
    <PortalProvider role="head" onLogout={onLogout}>
      {children}
    </PortalProvider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used inside a PortalProvider');
  return ctx;
}
