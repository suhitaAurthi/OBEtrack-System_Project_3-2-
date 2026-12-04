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
//
// Online (the app has a server address and the head or coordinator is
// signed in), the data is the shared Laravel database:
//   teachers           the department's teachers (with "on leave")
//   approved data      the approved offerings: who teaches each section and
//                      the routine; the same rows the teacher and student
//                      portals read, so an approval reaches them at once
//   working copy       the coordinator's draft, what was sent to the head
//                      and the head's notes (saved on the server, so the
//                      head sees them on another device)
//   notices            department notices; teachers and students read the
//                      ones meant for them
//   OBE targets        pass mark, attainment, attendance and load limits
//   OBE checklist      kept on each course's offering; the head approves the
//                      CO-PO mapping, the course's teachers tick the rest
//   activity log       every portal action, with who did it
// Offline (demo without a server), everything is the demo data below.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useDepartment } from './DepartmentContext';
import {
  yearsFromBatches,
  coursesFromServer,
  liveFromServer,
  cleanDraft,
  offeringPayloads,
  coursesOfChanges,
  withCoordinator,
  sessionOfBatch,
  offeringFor,
  labsFromOfferings,
} from '../data/adminSync';
import {
  YEARS,
  DEPARTMENT,
  INITIAL_TEACHERS,
  INITIAL_COURSES,
  INITIAL_DUTIES,
  INITIAL_NOTICES,
  DEFAULT_SETTINGS,
  DUTY_TYPES,
  LABS,
  OBE_CHECKLIST,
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
  const dept = useDepartment();
  const role = dept.session?.user?.role;
  const online = !!dept.online && (role === 'admin' || role === 'coordinator');

  // ---------- demo (offline) data ----------
  const [initial] = useState(seed);
  const [teachersDemo, setTeachersDemo] = useState(INITIAL_TEACHERS);
  const [liveDemo, setLiveDemo] = useState(initial.live);
  const [draftDemo, setDraftDemo] = useState(initial.draft);
  const [submittedDemo, setSubmittedDemo] = useState(initial.submitted);
  const [suggestionsDemo, setSuggestionsDemo] = useState(initial.suggestions);

  // ---------- kept in this session only (both modes, for now) ----------
  const [checklistState, setChecklist] = useState(() => initialChecklist(runningCourses(INITIAL_COURSES, YEARS)));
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

  // ---------- shared database (online) ----------
  const years = useMemo(() => (online ? yearsFromBatches() : YEARS), [online]);
  const courseMeta = useMemo(() => (online ? coursesFromServer(dept.offerings) : COURSE_META), [online, dept.offerings]);
  const teachersOnline = useMemo(
    () => dept.faculty.map((f) => ({ id: f.id, name: f.name, designation: f.designation, email: f.email, phone: f.phone || '', status: f.status || 'active', office: f.office || '' })),
    [dept.faculty]
  );
  const headId = online ? dept.faculty.find((f) => f.isHead)?.id : DEPARTMENT.headId;
  const teacherIds = useMemo(() => new Set(teachersOnline.map((t) => t.id)), [teachersOnline]);

  // The working copy as this device has it; saved to the server a moment
  // after each change, one save at a time, based on the version it started from.
  const server = dept.adminWorkspace;
  const [ws, setWs] = useState(null); // { version, draft, submitted, suggestions, liveDuties }
  const wsRef = useRef(null);
  wsRef.current = ws;
  const dirty = useRef(new Set());
  const saving = useRef(false);
  const timer = useRef(null);
  const queue = useRef(Promise.resolve());

  const fromServer = (w) => ({
    version: w?.version || 0,
    draft: w?.draft || null,
    submitted: { ...(w?.submitted || {}) },
    suggestions: w?.suggestions || [],
    liveDuties: w?.liveDuties || null,
  });

  // Take the server's copy when it is newer and nothing here is waiting to be saved.
  useEffect(() => {
    if (!online) {
      if (wsRef.current) setWs(null);
      return;
    }
    const cur = wsRef.current;
    if (!cur || ((server?.version || 0) > cur.version && !dirty.current.size && !saving.current)) setWs(fromServer(server));
  }, [online, server]); // eslint-disable-line react-hooks/exhaustive-deps

  const liveOnline = useMemo(() => {
    if (!online) return null;
    const live = liveFromServer({ courses: courseMeta, offerings: dept.offerings, years, liveDuties: ws?.liveDuties, coordinatorId: dept.coordinatorId });
    return { ...live, duties: live.duties.map((d) => (d.teacherId && !teacherIds.has(d.teacherId) ? { ...d, teacherId: null } : d)) };
  }, [online, courseMeta, dept.offerings, years, ws?.liveDuties, dept.coordinatorId, teacherIds]);

  const draftOnline = useMemo(() => {
    if (!online || !liveOnline) return null;
    const d = cleanDraft(ws?.draft, liveOnline, teacherIds);
    return { ...d, duties: withCoordinator(d.duties, dept.coordinatorId) };
  }, [online, liveOnline, ws?.draft, teacherIds, dept.coordinatorId]);

  const runSave = useCallback(() => {
    queue.current = queue.current.then(async () => {
      if (!dirty.current.size || !wsRef.current) return;
      const keys = [...dirty.current];
      dirty.current.clear();
      saving.current = true;
      const cur = wsRef.current;
      const payload = { version: cur.version };
      keys.forEach((k) => { payload[k] = cur[k]; });
      if (role !== 'admin') delete payload.liveDuties;
      try {
        const w = await dept.saveAdminWorkspace(payload);
        setWs((prev) => (prev ? { ...prev, version: w.version } : fromServer(w)));
        wsRef.current = { ...wsRef.current, version: w.version };
      } catch (e) {
        // 409: someone else saved first; their copy is shown (the banner says why).
        if (e.status === 409 && e.body?.workspace) {
          dirty.current.clear();
          setWs(fromServer(e.body.workspace));
        } else {
          keys.forEach((k) => dirty.current.add(k)); // try again with the next change
        }
      } finally {
        saving.current = false;
      }
    });
    return queue.current;
  }, [dept, role]);

  // The stored draft, minus removed teachers / courses no longer running.
  const cleanRef = useRef(null);
  cleanRef.current = (raw) => {
    const d = cleanDraft(raw, liveOnline, teacherIds);
    return { ...d, duties: withCoordinator(d.duties, dept.coordinatorId) };
  };

  const change = useCallback((key, fn) => {
    setWs((prev) => {
      const base = prev || fromServer(server);
      const current = key === 'draft' ? cleanRef.current(base.draft) : base[key];
      const next = typeof fn === 'function' ? fn(current) : fn;
      return { ...base, [key]: next };
    });
    dirty.current.add(key);
    clearTimeout(timer.current);
    timer.current = setTimeout(runSave, 400);
  }, [server, runSave]);

  // Head approves: the new approved data goes into the offerings, together
  // with the rest of the working copy, in one request.
  const applyLive = useCallback(async (newLive, changedCourseIds, { submitted } = {}) => {
    clearTimeout(timer.current);
    await queue.current;
    const cur = wsRef.current || fromServer(server);
    const byId = Object.fromEntries(courseMeta.map((c) => [c.id, c]));
    const next = { ...cur, submitted: submitted || cur.submitted, liveDuties: newLive.duties };
    dirty.current.clear();
    saving.current = true;
    try {
      const res = await dept.applyAdminChanges({
        version: cur.version,
        offerings: offeringPayloads(newLive, changedCourseIds, byId, dept.offerings),
        workspace: { draft: next.draft, submitted: next.submitted, suggestions: next.suggestions, liveDuties: next.liveDuties },
      });
      setWs(fromServer(res.workspace));
      return true;
    } catch (e) {
      if (e.status === 409 && e.body?.workspace) setWs(fromServer(e.body.workspace));
      return false;
    } finally {
      saving.current = false;
    }
  }, [dept, server, courseMeta]);

  // Forget "sent" marks for changes that no longer exist.
  const live = online ? liveOnline : liveDemo;
  const draft = online ? draftOnline : draftDemo;
  const submitted = online ? ws?.submitted || {} : submittedDemo;
  useEffect(() => {
    if (!live || !draft) return;
    const keys = new Set(computeChanges(live, draft).map((c) => c.key));
    const stale = Object.keys(submitted).filter((k) => !keys.has(k));
    if (!stale.length) return;
    const drop = (prev) => {
      const next = { ...prev };
      stale.forEach((k) => delete next[k]);
      return next;
    };
    if (online) change('submitted', drop);
    else setSubmittedDemo(drop);
  }, [live, draft]); // eslint-disable-line react-hooks/exhaustive-deps

  // Online the checklist is what is saved on each running course's offering
  // (nothing ticked until someone ticks it).
  const running = useMemo(() => runningCourses(courseMeta, years), [courseMeta, years]);
  const checklistOnline = useMemo(() => {
    if (!online) return null;
    const out = {};
    running.forEach((c) => {
      const saved = offeringFor(c, dept.offerings)?.checklist || {};
      out[c.id] = Object.fromEntries(OBE_CHECKLIST.map((i) => [i.key, !!saved[i.key]?.done]));
    });
    return out;
  }, [online, running, dept.offerings]);
  const settingsOnline = useMemo(() => ({ ...DEFAULT_SETTINGS, ...(dept.obeTargets || {}) }), [dept.obeTargets]);
  const logOnline = useCallback((actor, text) => {
    dept.logActivity(text).catch(() => {});
  }, [dept]);

  const value = online
    ? {
      online: true,
      ready: !!liveOnline && !!draftOnline,
      years, courseMeta, headId,
      teachers: teachersOnline,
      setTeachers: () => {},
      live: liveOnline,
      setLive: () => {},
      applyLive,
      draft: draftOnline,
      setDraft: (fn) => change('draft', fn),
      submitted,
      setSubmitted: (fn) => change('submitted', fn),
      suggestions: ws?.suggestions || [],
      setSuggestions: (fn) => change('suggestions', fn),
      setLiveDuties: (fn) => change('liveDuties', fn),
      checklist: checklistOnline, setChecklist: () => {},
      notices: dept.deptNotices || [], setNotices: () => {},
      settings: settingsOnline, setSettings: () => {},
      activity: dept.activity || [], log: logOnline,
      dept,
    }
    : {
      online: false,
      ready: true,
      years, courseMeta, headId,
      teachers: teachersDemo, setTeachers: setTeachersDemo,
      live: liveDemo, setLive: setLiveDemo,
      draft: draftDemo, setDraft: setDraftDemo,
      submitted: submittedDemo, setSubmitted: setSubmittedDemo,
      suggestions: suggestionsDemo, setSuggestions: setSuggestionsDemo,
      checklist: checklistState, setChecklist, notices, setNotices, settings, setSettings, activity, log,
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
  const YRS = st.years;
  const metaById = useMemo(() => Object.fromEntries(st.courseMeta.map((c) => [c.id, c])), [st.courseMeta]);
  const withAssign = useCallback((assign) => st.courseMeta.map((c) => ({ ...c, assign: assign[c.id] || EMPTY })), [st.courseMeta]);
  const courses = useMemo(() => withAssign(src.assign), [src.assign, withAssign]);
  const coursesById = useMemo(() => Object.fromEntries(courses.map((c) => [c.id, c])), [courses]);
  const running = useMemo(() => runningCourses(courses, YRS), [courses, YRS]);
  const routines = src.routines;
  const duties = src.duties;
  const clashes = useMemo(() => findClashes(routines, coursesById), [routines, coursesById]);
  const loads = useMemo(() => {
    const out = {};
    st.teachers.forEach((t) => (out[t.id] = teacherLoad(t.id, running, routines, coursesById)));
    return out;
  }, [st.teachers, running, routines, coursesById]);

  // Clashes the coordinator's working copy would have if everything were approved.
  const draftClashIds = useMemo(() => {
    const byId = Object.fromEntries(withAssign(st.draft.assign).map((c) => [c.id, c]));
    return new Set(findClashes(st.draft.routines, byId).flatMap((c) => c.slots.map((x) => x.id)));
  }, [st.draft, withAssign]);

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

  const headTeacher = teachersById[st.headId];
  const coordDuty = st.live.duties.find((d) => d.type === 'routine' && d.teacherId);
  const coordinatorTeacher = coordDuty ? teachersById[coordDuty.teacherId] : null;
  const me = role === 'head' ? headTeacher : coordinatorTeacher;

  const log = (text) => st.log(actor, text);
  const nameOf = (id) => teachersById[id]?.name || 'Unknown teacher';
  const codeOf = (id) => metaById[id]?.code || 'a course';
  const sectionsText = (secs) => (secs.length === 2 ? 'Sections A and B' : `Section ${secs[0]}`);
  const dutyLabel = (d) => DUTY_TYPES.find((x) => x.key === d?.type)?.label;

  // Online: a refused request already shows its reason in the app's banner.
  const quiet = (p) => Promise.resolve(p).catch(() => null);

  // ---------- teachers (head) ----------
  const addTeacher = ({ name, email, phone, designation }) => {
    if (st.online) {
      quiet(st.dept.addTeacher({ name, email, phone, designation })).then((res) => res && log(`Added teacher ${name.trim()}`));
      return null;
    }
    const t = { id: uid('t'), name: name.trim(), email: email.trim(), phone: (phone || '').trim(), designation, status: 'active' };
    st.setTeachers((prev) => [...prev, t]);
    log(`Added teacher ${t.name}`);
    return t.id;
  };

  const updateTeacher = (id, patch) => {
    if (st.online) {
      quiet(st.dept.updateTeacher(id, patch)).then((res) => {
        if (!res) return;
        if (patch.status) log(`Marked ${nameOf(id)} as ${patch.status === 'leave' ? 'on leave' : 'active'}`);
        else log(`Updated details of ${patch.name || nameOf(id)}`);
      });
      return;
    }
    st.setTeachers((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    if (patch.status) log(`Marked ${nameOf(id)} as ${patch.status === 'leave' ? 'on leave' : 'active'}`);
    else log(`Updated details of ${patch.name || nameOf(id)}`);
  };

  const removeTeacher = (id) => {
    const name = nameOf(id);
    if (st.online) {
      // The server takes them off their courses (approved data); the working
      // copy drops them when it is next compared with the teacher list.
      quiet(st.dept.removeTeacher(id)).then((res) => {
        if (res === null) return;
        st.setDraft((d) => d);
        log(`Removed teacher ${name}; their courses and duties are now unassigned`);
      });
      return;
    }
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
  // KUET (online): a course's teachers take both sections.
  const bothSections = (a) => {
    if (!st.online) return a;
    const all = [...new Set([...(a.A || []), ...(a.B || [])])];
    return { A: all, B: [...all] };
  };

  const setCourseAssign = (courseId, assignIn) => {
    const assign = bothSections(assignIn);
    st.setDraft((d) => applyChange(d, { type: 'course', courseId }, assign));
    const describe = (sec) => (assign[sec].length ? assign[sec].map(nameOf).join(', ') : 'nobody');
    log(`Changed ${codeOf(courseId)} teachers: Section A ${describe('A')}, Section B ${describe('B')}`);
  };

  const assignTeacherToCourse = (teacherId, courseId, sections) => {
    st.setDraft((d) => {
      const cur = d.assign[courseId] || EMPTY;
      const next = {};
      const secs = st.online && sections.length ? ['A', 'B'] : sections;
      ['A', 'B'].forEach((s) => {
        const without = cur[s].filter((x) => x !== teacherId);
        next[s] = secs.includes(s) ? [...without, teacherId] : without;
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
    const { routines: drafted, unplaced } = generateRoutines(withAssign(st.draft.assign), YRS, { onlyYear: year, keep: st.draft.routines });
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
    if (st.online) {
      const newLive = list.reduce((acc, c) => applyChange(acc, c, c.after), st.live);
      const sent = { ...st.submitted };
      list.forEach((c) => delete sent[c.key]);
      return st.applyLive(newLive, coursesOfChanges(list), { submitted: sent }).then((ok) => {
        if (ok) log(`Approved ${list.length} change${list.length > 1 ? 's' : ''} from the coordinator`);
        return ok;
      });
    }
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
    if (st.online) {
      quiet(teacherId ? st.dept.setCoordinator(teacherId) : null).then((res) => {
        if (teacherId && res === null) return;
        log(teacherId ? `Made ${nameOf(teacherId)} the course and routine coordinator` : 'Left the coordinator post vacant');
      });
      return;
    }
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
    if (st.online) {
      // saved on the course's offering; the server writes the log line
      const off = offeringFor(metaById[courseId] || { id: courseId }, st.dept.offerings);
      if (!off) {
        quiet(st.dept.call(() => Promise.reject(new Error(`${codeOf(courseId)} has no teachers yet. Its checklist starts once the course is assigned.`))));
        return;
      }
      quiet(st.dept.setChecklistItem(off.id, key, nextValue));
      return;
    }
    st.setChecklist((prev) => ({ ...prev, [courseId]: { ...prev[courseId], [key]: nextValue } }));
    if (key === 'mapping') log(`${nextValue ? 'Approved' : 'Withdrew approval of'} CO-PO mapping for ${codeOf(courseId)}`);
  };

  const updateSettings = (patch) => {
    if (st.online) {
      quiet(st.dept.saveObeTargets({ ...st.settings, ...patch })).then((res) => res && log('Updated OBE and workload targets'));
      return;
    }
    st.setSettings((prev) => ({ ...prev, ...patch }));
    log('Updated OBE and workload targets');
  };

  // Who reads a notice: the composer's audience label → { kind, batch?, teacherIds? }.
  const audienceTo = (audience, teacherIds) => {
    if (teacherIds) return { kind: 'teachers_list', teacherIds };
    if (audience === 'All teachers') return { kind: 'teachers' };
    if (audience === 'All students') return { kind: 'students' };
    const y = YRS.find((x) => audience === `${x.label} students (${x.batch})`);
    return y ? { kind: 'batch', batch: y.batch } : { kind: 'everyone' };
  };

  const addNotice = ({ title, body, audience, pinned, teacherIds }) => {
    if (st.online) {
      const to = audienceTo(audience, teacherIds);
      quiet(st.dept.postDeptNotice({ title: title.trim(), body: body.trim(), audience, pinned: !!pinned, to }))
        .then((n) => n && log(`Posted notice "${n.title}" to ${audience}`));
      return;
    }
    const n = { id: uid('n'), title: title.trim(), body: body.trim(), audience, pinned: !!pinned, date: new Date().toISOString().slice(0, 10) };
    st.setNotices((prev) => [n, ...prev]);
    log(`Posted notice "${n.title}" to ${audience}`);
  };

  const removeNotice = (id) => {
    const n = st.notices.find((x) => x.id === id);
    if (st.online) {
      quiet(st.dept.deleteDeptNotice(id).then(() => true)).then((done) => done && log(`Deleted notice "${n?.title}"`));
      return;
    }
    st.setNotices((prev) => prev.filter((x) => x.id !== id));
    log(`Deleted notice "${n?.title}"`);
  };

  const togglePin = (id) => {
    if (st.online) {
      const n = st.notices.find((x) => x.id === id);
      if (n) quiet(st.dept.pinDeptNotice(id, !n.pinned));
      return;
    }
    st.setNotices((prev) => prev.map((x) => (x.id === id ? { ...x, pinned: !x.pinned } : x)));
  };

  const remindCourseTeachers = (courseId, missing) => {
    const course = coursesById[courseId];
    const ids = [...new Set([...course.assign.A, ...course.assign.B])];
    addNotice({
      title: `${course.code}: OBE items pending`,
      body: `Please complete: ${missing.join('; ')}.`,
      audience: ids.map(nameOf).join(', ') || 'course teachers',
      teacherIds: ids.length ? ids : undefined,
    });
  };

  const value = {
    role, actor, me, headTeacher, coordinatorTeacher,
    years: YRS,
    online: st.online,
    // online: each batch's own session (2K22's 3rd Year 2nd Term is 2024-2025)
    sessionLabel: st.online
      ? [...new Set(YRS.map((y) => sessionOfBatch(y.batch, st.dept.offerings)))].join(' / ')
      : DEPARTMENT.session,
    teachers: st.teachers, teachersById, addTeacher, updateTeacher, removeTeacher, loads,
    courses, coursesById, running, setCourseAssign, assignTeacherToCourse,
    duties, addDuty, setDutyTeacher, removeDuty, setCoordinator,
    // labs for lab-in-charge duties: online, the rooms of the real lab classes
    labs: st.online ? labsFromOfferings(st.dept.offerings) : LABS,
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
