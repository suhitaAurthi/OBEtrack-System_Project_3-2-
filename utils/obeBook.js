// obeBook.js — the "course book": one CO-PO attainment workbook per course
// per batch, held as plain data.
//
// A book follows the department workbook sheet for sheet (see utils/obe.js
// for the calculation). A theory course and its sessional share one book,
// exactly as they share one workbook: the theory teacher fills the CT,
// assignment and term-final sheets, the lab teacher the lab-activity sheet.
//
//   book.cos / book.copo   CourseProfile + COPOMap — start from the approved
//                          curriculum (data/curriculum.js) for ANY course
//   book.theory            { ct, assign, secA, secB }   (null for a sessional)
//   book.lab               LabActivity sheet            (null for theory only)
//   book.labels / info     names, dates and topics of tests (app only)
//   book.published         which marks students may see (app only)

import { ATTENDANCE_MARK_SCALE } from '../data/studentData';
import { PO_KEYS, findCourse, peosOfPo, poIndex } from '../data/curriculum';
import { addDays, hashString, todayISO } from './dates';
import {
  CO_COUNT,
  PO_COUNT,
  computeCourse,
  emptyLabBook,
  emptyTheoryBook,
  grid,
  peoFromPo,
} from './obe';

export const bookIdOf = (courseId, batchId) => `${courseId}|${batchId}`;
export const bookIdFor = (offering) => bookIdOf(offering.courseId, offering.batchId);

// ─── Sheets a teacher fills in ─────────────────────────────────────────────
// groups × per = columns of the sheet's allocation table.
export const SHEETS = {
  ct: { key: 'ct', part: 'theory', title: 'Class tests', one: 'class test', groups: 3, per: 3, group: (g) => `CT ${g + 1}`, col: (c) => `Q${(c % 3) + 1}` },
  assign: { key: 'assign', part: 'theory', title: 'Assignments', one: 'assignment', groups: 3, per: 3, group: (g) => `Assignment ${g + 1}`, col: (c) => `Q${(c % 3) + 1}` },
  secA: { key: 'secA', part: 'theory', title: 'Term final · Section A', one: 'question', groups: 4, per: 4, group: (g) => `Question ${g + 1}`, col: (c) => `${Math.floor(c / 4) + 1}(${'abcd'[c % 4]})` },
  secB: { key: 'secB', part: 'theory', title: 'Term final · Section B', one: 'question', groups: 4, per: 4, group: (g) => `Question ${g + 1}`, col: (c) => `${Math.floor(c / 4) + 1}(${'abcd'[c % 4]})` },
  lab: { key: 'lab', part: 'lab', title: 'Lab activities', one: 'activity', groups: 5, per: 3, group: (g) => `Activity ${g + 1}`, col: (c) => `Q${(c % 3) + 1}` },
};

export const DEFAULT_LAB_LABELS = ['Lab tasks', 'Lab reports', 'Lab test', 'Spot test', 'Project'];

// The object of a book that holds a sheet's allocation and marks.
export function sheetOf(book, sheet) {
  if (sheet === 'lab') return book.lab;
  return book.theory ? book.theory[sheet] : null;
}

export function groupLabel(book, sheet, g) {
  const custom = book.labels && book.labels[sheet] && book.labels[sheet][g];
  return custom || SHEETS[sheet].group(g);
}

export const groupCols = (sheet, g) => Array.from({ length: SHEETS[sheet].per }, (_, i) => g * SHEETS[sheet].per + i);

// One column of an allocation table → the marks it carries and its CO.
export function colInfo(alloc, c) {
  let max = 0;
  let co = -1;
  for (let i = 0; i < CO_COUNT; i += 1) {
    const v = Number(alloc[i][c]) || 0;
    if (v > 0) {
      max += v;
      if (co < 0) co = i;
    }
  }
  return { max, co };
}

// New allocation table with column c carrying `marks` for CO index `co`.
export function withColumn(alloc, c, marks, co) {
  return alloc.map((row, i) => row.map((v, j) => (j === c ? (i === co && marks > 0 ? marks : 0) : v)));
}

export function groupTotal(alloc, sheet, g) {
  return groupCols(sheet, g).reduce((s, c) => s + colInfo(alloc, c).max, 0);
}

export function groupCos(alloc, sheet, g) {
  const set = new Set();
  groupCols(sheet, g).forEach((c) => {
    const { co, max } = colInfo(alloc, c);
    if (max > 0) set.add(co);
  });
  return [...set].sort();
}

// How many students have at least one mark in a group of columns.
export function groupEntered(marksByRoll, cols, pick = (m) => m) {
  let n = 0;
  Object.keys(marksByRoll || {}).forEach((roll) => {
    const row = pick(marksByRoll[roll]) || [];
    if (cols.some((c) => row[c] != null)) n += 1;
  });
  return n;
}

// ─── Publishing ────────────────────────────────────────────────────────────
// Keys: 'ct:0'..'ct:2', 'assign:0'..'assign:2', 'attn', 'final',
//       'lab:0'..'lab:4', 'lab:attn', 'lab:quiz', 'lab:viva', 'lab:other'
export const pubKey = (sheet, g) => (sheet === 'secA' || sheet === 'secB' ? 'final' : `${sheet}:${g}`);
export const isPublished = (book, key) => Boolean(book.published && book.published[key]);

// The book as a student may see it: unpublished tests removed entirely, so
// nothing about them (not even the CO mapping) reaches the student portal.
export function publishedBook(book) {
  const pub = book.published || {};
  const strip = (cfg, sheet) => {
    const hide = [];
    for (let g = 0; g < SHEETS[sheet].groups; g += 1) if (!pub[pubKey(sheet, g)]) hide.push(...groupCols(sheet, g));
    if (!hide.length) return cfg;
    const marks = {};
    Object.keys(cfg.marks).forEach((roll) => { marks[roll] = (cfg.marks[roll] || []).map((v, c) => (hide.includes(c) ? null : v)); });
    return { ...cfg, alloc: cfg.alloc.map((row) => row.map((v, c) => (hide.includes(c) ? 0 : v))), marks };
  };
  const out = { ...book };
  if (book.theory) {
    const t = book.theory;
    out.theory = {
      ct: strip(t.ct, 'ct'),
      assign: { ...strip(t.assign, 'assign'), attn: pub.attn ? t.assign.attn : {} },
      secA: strip(t.secA, 'secA'),
      secB: strip(t.secB, 'secB'),
    };
  }
  if (book.lab) {
    const l = book.lab;
    const hide = [];
    for (let g = 0; g < SHEETS.lab.groups; g += 1) if (!pub[`lab:${g}`]) hide.push(...groupCols('lab', g));
    const marks = {};
    Object.keys(l.marks).forEach((roll) => {
      const e = l.marks[roll] || {};
      marks[roll] = {
        attn: pub['lab:attn'] ? e.attn : null,
        quiz: pub['lab:quiz'] ? e.quiz : null,
        viva: pub['lab:viva'] ? e.viva : null,
        other: pub['lab:other'] ? e.other : null,
        act: (e.act || []).map((v, c) => (hide.includes(c) ? null : v)),
      };
    });
    out.lab = { ...l, alloc: l.alloc.map((row) => row.map((v, c) => (hide.includes(c) ? 0 : v))), marks };
  }
  return out;
}

// The book with only the work that has marks: a test that is set but not
// yet held (or a term-final paper that is mapped but not yet marked) would
// otherwise count as zero for everyone. Used for the "so far" view; the
// exported workbook always carries everything.
export function markedBook(book) {
  const out = { ...book };
  const stripGroups = (cfg, sheet, pick, keepAll) => {
    const hide = [];
    for (let g = 0; g < SHEETS[sheet].groups; g += 1) {
      const cols = groupCols(sheet, g);
      if (!keepAll && groupTotal(cfg.alloc, sheet, g) > 0 && groupEntered(cfg.marks, cols, pick) === 0) hide.push(...cols);
    }
    return hide.length ? { ...cfg, alloc: cfg.alloc.map((row) => row.map((v, c) => (hide.includes(c) ? 0 : v))) } : cfg;
  };
  if (book.theory) {
    const t = book.theory;
    const all16 = Array.from({ length: 16 }, (_, c) => c);
    const finalMarked = groupEntered(t.secA.marks, all16) + groupEntered(t.secB.marks, all16) > 0;
    const blank = (cfg) => ({ ...cfg, alloc: cfg.alloc.map((row) => row.map(() => 0)) });
    out.theory = {
      ct: stripGroups(t.ct, 'ct'),
      assign: stripGroups(t.assign, 'assign'),
      secA: finalMarked ? t.secA : blank(t.secA),
      secB: finalMarked ? t.secB : blank(t.secB),
    };
  }
  if (book.lab) out.lab = stripGroups(book.lab, 'lab', (m) => (m ? m.act : null));
  return out;
}

// Is anything set but not yet marked? (decides whether "so far" differs)
export function hasUnmarkedWork(book) {
  const m = markedBook(book);
  const same = (a, b) => JSON.stringify(a.alloc) === JSON.stringify(b.alloc);
  if (book.theory && !['ct', 'assign', 'secA', 'secB'].every((k) => same(book.theory[k], m.theory[k]))) return true;
  if (book.lab && !same(book.lab, m.lab)) return true;
  return false;
}

// Finished = nothing set-but-unmarked AND the end-of-course parts are in
// (term-final scripts for a theory course; quiz or viva for a sessional).
export function isComplete(book) {
  if (hasUnmarkedWork(book)) return false;
  const all16 = Array.from({ length: 16 }, (_, c) => c);
  if (book.theory && groupEntered(book.theory.secA.marks, all16) + groupEntered(book.theory.secB.marks, all16) === 0) return false;
  if (book.lab && !Object.values(book.lab.marks).some((m) => m && (m.quiz != null || m.viva != null))) return false;
  return true;
}

// ─── A new book from the curriculum ────────────────────────────────────────

export function copoFromCos(cos) {
  const m = grid(CO_COUNT, PO_COUNT);
  cos.slice(0, CO_COUNT).forEach((co, i) => (co.pos || []).forEach((key) => {
    const po = poIndex(key);
    if (po >= 0) m[i][po] = 1;
  }));
  return m;
}

// The CO list and CO→PO map of a course exactly as the curriculum has them.
export function curriculumProfile(courseId) {
  const course = findCourse(courseId);
  const cos = course
    ? course.cos.slice(0, CO_COUNT).map((c) => ({ no: c.no, text: c.text, levels: [...(c.levels || [])], pos: [...(c.pos || [])], summaryPos: c.summaryPos }))
    : [1, 2, 3, 4].map((no) => ({ no, text: `Course outcome ${no}`, levels: [], pos: [] }));
  return { course, cos, copo: copoFromCos(cos) };
}

export function newBook({ courseId, batchId, session, year, term }) {
  const { course, cos, copo } = curriculumProfile(courseId);
  const kinds = course ? course.parts.map((p) => p.kind) : ['theory'];
  const lab = kinds.some((k) => k !== 'theory') ? { ...emptyLabBook(), manualWt: [0, 0, 0, 0, 0] } : null;
  return {
    id: bookIdOf(courseId, batchId),
    courseId,
    batchId,
    session,
    year,
    term,
    title: course ? course.title : courseId,
    threshold: 55,
    cos,
    copo,
    theory: kinds.includes('theory') ? stripEngineOnly(emptyTheoryBook()) : null,
    lab: lab ? stripEngineOnly(lab) : null,
    labels: { lab: [...DEFAULT_LAB_LABELS] },
    info: {},
    published: {},
  };
}

// threshold / cos / copo live on the book, not on its parts.
function stripEngineOnly(part) {
  const { kind, threshold, cos, copo, ...rest } = part;
  return rest;
}

// ─── Calculation ───────────────────────────────────────────────────────────

export function engineInput(book, roster) {
  return {
    roster,
    theory: book.theory ? { ...book.theory, threshold: book.threshold, copo: book.copo } : null,
    lab: book.lab ? { ...book.lab, threshold: book.threshold, copo: book.copo } : null,
  };
}

// computeBook(book, roster) → the engine's result. Books are replaced, never
// mutated, so the result is remembered per book object.
const RESULTS = new WeakMap();
export function computeBook(book, roster) {
  const hit = RESULTS.get(book);
  if (hit && hit.roster === roster) return hit.result;
  const result = computeCourse(engineInput(book, roster));
  RESULTS.set(book, { roster, result });
  return result;
}

// Which variants (workbook blocks) make sense for a book.
export function variantsOf(book) {
  const list = [];
  if (book.theory) list.push({ value: 'theory', label: 'Theory' });
  if (book.lab) list.push({ value: 'lab', label: 'Lab' });
  if (book.theory && book.lab) {
    list.push({ value: 'tl', label: 'Theory + Lab' });
    list.push({ value: 'unnorm', label: 'Unnormed' });
    list.push({ value: 'eqwt', label: 'Equal wt' });
  }
  return list;
}

export const defaultVariant = (book) => (book.theory && book.lab ? 'tl' : book.theory ? 'theory' : 'lab');

// Course-level series for the graphs: % of students who achieved each CO,
// PO (as on the workbook's Charts sheet) and PEO (curriculum Section 13).
export function attainmentSeries(book, result, variant) {
  const nCo = Math.max(book.cos.length, 1);
  const co = result.co[variant].per.slice(0, nCo).map((p, i) => ({ label: `CO${i + 1}`, value: p.pct, measured: p.measured, level: p.level, count: p.count, avg: p.avg }));
  const poKey = variant;
  const poBase = variant === 'unnorm' || variant === 'eqwt' ? 'tl' : variant;
  const po = result.poMax[poKey].per.map((p, i) => ({
    label: `PO(${PO_KEYS[i]})`,
    value: p.pct,
    measured: p.measured,
    level: p.level,
    count: p.count,
    weighted: result.po[poBase].per[i].pct,
  }));
  const peoVals = peoFromPo(po.map((p) => p.value || 0), po.map((p) => p.measured), PO_KEYS.map((_, i) => peosOfPo(i)));
  const peo = peoVals.map((v, i) => ({ label: `PEO${i + 1}`, value: v, measured: v != null }));
  return { co, po, peo };
}

// One student's own series (percent of marks, not percent of students).
export function studentSeries(book, result, roll, variant) {
  const i = result.students.findIndex((s) => s.roll === roll);
  if (i < 0) return null;
  const nCo = Math.max(book.cos.length, 1);
  const poBase = variant === 'unnorm' || variant === 'eqwt' ? 'tl' : variant;
  const co = result.co[variant].pct[i].slice(0, nCo).map((v, c) => ({ label: `CO${c + 1}`, value: v, measured: result.co[variant].per[c].measured, achieved: v >= result.threshold }));
  const po = result.po[poBase].value[i].map((v, p) => ({ label: `PO(${PO_KEYS[p]})`, value: v * 100, measured: result.po[poBase].per[p].measured, achieved: v * 100 >= result.threshold }));
  const peoVals = peoFromPo(po.map((p) => p.value), po.map((p) => p.measured), PO_KEYS.map((_, k) => peosOfPo(k)));
  const peo = peoVals.map((v, k) => ({ label: `PEO${k + 1}`, value: v, measured: v != null, achieved: v != null && v >= result.threshold }));
  return { co, po, peo, student: result.students[i] };
}

// ─── Attendance marks from the attendance register ─────────────────────────
// attendance % → marks out of `max`, on the department scale
// (ATTENDANCE_MARK_SCALE: 90%+ full marks … below 60% nothing).
export function attendanceMark(pct, max) {
  const step = ATTENDANCE_MARK_SCALE.find((x) => pct >= x.min);
  return Math.round((step ? step.share : 0) * max * 2) / 2;
}

// ─── Demo data ─────────────────────────────────────────────────────────────
// Stable pseudo-random 0..1 for a key (same student → same marks every run).
export function unit(key) {
  let h = hashString(key) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

const half = (n) => Math.round(n * 2) / 2;

// plan question: [marks, coNo]
function fillGroup(cfg, sheet, g, qs) {
  let alloc = cfg.alloc;
  qs.forEach(([marks, coNo], i) => { alloc = withColumn(alloc, g * SHEETS[sheet].per + i, marks, coNo - 1); });
  cfg.alloc = alloc;
}

function seedMarks(cfg, cols, roster, bookId, tag, skipRate = 0.03) {
  roster.forEach(({ roll }) => {
    if (unit(`${roll}|${bookId}|${tag}|sat`) < skipRate) return; // didn't sit
    const ability = 0.38 + unit(`${roll}|${bookId}|ability`) * 0.57;
    const row = (cfg.marks[roll] || Array.from({ length: cfg.alloc[0].length }, () => null)).slice();
    cols.forEach((c) => {
      const { max } = colInfo(cfg.alloc, c);
      if (!max) return;
      const noise = (unit(`${roll}|${bookId}|${tag}|${c}`) - 0.5) * 0.36;
      row[c] = half(Math.max(0.1, Math.min(1, ability + noise)) * max);
    });
    cfg.marks[roll] = row;
  });
}

const FINAL_SHAPES = [[10, 10, 15], [12, 11, 12], [8, 12, 15], [15, 20]];

function seedFinal(book, roster, theoryCos) {
  ['secA', 'secB'].forEach((key, si) => {
    const cfg = book.theory[key];
    for (let q = 0; q < 4; q += 1) {
      const shape = FINAL_SHAPES[(q + si) % FINAL_SHAPES.length];
      fillGroup(cfg, key, q, shape.map((m, p) => [m, theoryCos[(q + p + si * 2) % theoryCos.length]]));
    }
    roster.forEach(({ roll }) => {
      const skip = Math.floor(unit(`${roll}|${book.id}|${key}|skip`) * 4);
      const two = unit(`${roll}|${book.id}|${key}|two`) < 0.06;
      const answered = [0, 1, 2, 3].filter((q) => q !== skip).slice(0, two ? 2 : 3);
      const ability = 0.38 + unit(`${roll}|${book.id}|ability`) * 0.57;
      const row = Array.from({ length: 16 }, () => null);
      answered.forEach((q) => groupCols(key, q).forEach((c) => {
        const { max } = colInfo(cfg.alloc, c);
        if (!max) return;
        const noise = (unit(`${roll}|${book.id}|${key}|${c}`) - 0.5) * 0.4;
        row[c] = Math.max(0.5, half(Math.max(0.08, Math.min(1, ability + noise)) * max));
      }));
      cfg.marks[roll] = row;
    });
  });
}

// plan: see DEMO_PLANS below.
export function buildDemoBook(base, plan, roster) {
  const book = newBook(base);
  const today = todayISO();
  const nCo = book.cos.length;
  const hasLab = Boolean(book.lab) && plan.lab !== false;
  const theoryCos = Array.from({ length: hasLab && book.theory ? nCo - 1 : nCo }, (_, i) => i + 1);
  const labCos = hasLab ? (book.theory ? [nCo - 1, nCo] : Array.from({ length: nCo }, (_, i) => i + 1)) : [];
  const info = {};
  const published = {};

  if (book.theory) {
    const t = book.theory;
    const cts = plan.ct || [
      { qs: [[10, theoryCos[0]], [10, theoryCos[1 % theoryCos.length]]], held: -150, pub: true },
      { qs: [[10, theoryCos[1 % theoryCos.length]], [10, theoryCos[2 % theoryCos.length]]], held: -120, pub: true },
      { qs: [[20, theoryCos[theoryCos.length - 1]]], held: -95, pub: true },
    ];
    cts.forEach((ct, g) => {
      fillGroup(t.ct, 'ct', g, ct.qs);
      info[`ct:${g}`] = { date: addDays(today, ct.held), topic: ct.topic || '' };
      if (ct.held < 0 && ct.marks !== false) seedMarks(t.ct, groupCols('ct', g), roster, book.id, `ct${g}`);
      if (ct.pub) published[`ct:${g}`] = true;
    });
    const asg = plan.assign || { total: 10, items: [{ qs: [[10, theoryCos[1 % theoryCos.length]]], held: -110, pub: true }] };
    t.assign.total = asg.total;
    t.assign.eqWt = true;
    asg.items.forEach((a, g) => {
      fillGroup(t.assign, 'assign', g, a.qs);
      info[`assign:${g}`] = { date: addDays(today, a.held), topic: a.topic || '' };
      if (a.held < 0) seedMarks(t.assign, groupCols('assign', g), roster, book.id, `asg${g}`, 0.02);
      if (a.pub) published[`assign:${g}`] = true;
    });
    if (plan.final) {
      seedFinal(book, roster, theoryCos);
      const attnMax = 30 - t.assign.total;
      roster.forEach(({ roll }) => { t.assign.attn[roll] = half(attnMax * (0.55 + unit(`${roll}|${book.id}|attn`) * 0.45)); });
      if (plan.final === 'published') {
        published.final = true;
        published.attn = true;
      }
    } else if (plan.finalPaper) {
      // Question paper already mapped to COs, scripts not marked yet.
      ['secA', 'secB'].forEach((key, si) => {
        for (let q = 0; q < 4; q += 1) {
          const shape = FINAL_SHAPES[(q + si) % FINAL_SHAPES.length];
          fillGroup(t[key], key, q, shape.map((m, p) => [m, theoryCos[(q + p + si * 2) % theoryCos.length]]));
        }
      });
    }
  }

  if (hasLab) {
    const l = book.lab;
    const lp = plan.lab || {
      coMapped: 50,
      manualWt: [20, 10, 20, 0, 0],
      acts: [
        { qs: [[10, labCos[0]], [10, labCos[labCos.length - 1]]], done: true, pub: true },
        { qs: [[10, labCos[labCos.length - 1]]], done: true, pub: true },
        { qs: [[20, labCos[labCos.length - 1]]], done: true, pub: true },
      ],
      fixed: true,
    };
    l.coMapped = lp.coMapped;
    l.manualWt = lp.manualWt;
    l.eqWt = false;
    const actCols = [];
    lp.acts.forEach((a, g) => {
      fillGroup(l, 'lab', g, a.qs);
      if (a.label) book.labels.lab[g] = a.label;
      if (a.done) actCols.push(...groupCols('lab', g));
      if (a.pub) published[`lab:${g}`] = true;
    });
    // lab marks are { attn, quiz, viva, other, act[] } per roll
    const tmp = { alloc: l.alloc, marks: {} };
    seedMarks(tmp, actCols, roster, book.id, 'lab', 0);
    roster.forEach(({ roll }) => {
      const ability = 0.38 + unit(`${roll}|${book.id}|ability`) * 0.57;
      const fx = (k, max) => (lp.fixed ? half(Math.max(0.2, Math.min(1, ability + (unit(`${roll}|${book.id}|lab|${k}`) - 0.5) * 0.3)) * max) : null);
      l.marks[roll] = { attn: lp.fixed ? Math.round(l.attnMax * (0.6 + unit(`${roll}|${book.id}|labattn`) * 0.4)) : null, quiz: fx('quiz', l.quizMax), viva: fx('viva', l.vivaMax), other: null, act: tmp.marks[roll] || [] };
    });
    if (lp.fixed) ['lab:attn', 'lab:quiz', 'lab:viva'].forEach((k) => { published[k] = true; });
  }

  book.info = info;
  book.published = published;
  return book;
}

// What each demo course looks like. Courses not listed here that are in an
// earlier term (archived) get a complete book; everything else starts empty.
const DEMO_PLANS = {
  'CSE3209|2K22': {
    ct: [
      { qs: [[10, 1], [10, 1]], held: -32, pub: true, topic: 'Agents, uninformed search' },
      { qs: [[10, 2], [10, 3]], held: -14, pub: true, topic: 'Informed and adversarial search' },
      { qs: [[20, 3]], held: 6, topic: 'Knowledge representation' },
    ],
    assign: { total: 10, items: [{ qs: [[10, 2]], held: -9, pub: true, topic: 'Heuristics for the 8-puzzle' }] },
    finalPaper: true,
    lab: {
      coMapped: 50,
      manualWt: [20, 10, 20, 0, 0],
      acts: [
        { label: 'Lab tasks', qs: [[10, 3], [10, 4]], done: true, pub: true },
        { label: 'Lab reports', qs: [[10, 4]], done: true, pub: false },
        { label: 'Lab test', qs: [[20, 4]], done: false },
      ],
      fixed: false,
    },
  },
  // Term final already marked (not yet published): the whole workbook is full.
  'CSE4105|2K21': {
    ct: [
      { qs: [[10, 1], [10, 2]], held: -60, pub: true, topic: 'Layering, physical and data link layer' },
      { qs: [[10, 2], [10, 3]], held: -38, pub: true, topic: 'IP addressing and routing' },
      { qs: [[20, 3]], held: -17, pub: true, topic: 'Transport layer, TCP' },
    ],
    assign: { total: 10, items: [{ qs: [[10, 3]], held: -25, pub: true, topic: 'Subnetting a campus network' }] },
    final: 'marked',
    lab: false,
  },
  'CSE3211|2K22': {
    ct: [
      { qs: [[10, 1], [10, 2]], held: -27, pub: true, topic: 'Lexical analysis, regular expressions' },
      { qs: [[20, 2]], held: -10, pub: true, topic: 'Top-down parsing' },
      { qs: [[10, 3], [10, 4]], held: 9, topic: 'Syntax-directed translation' },
    ],
    assign: { total: 0, items: [] },
    lab: false,
  },
  'CSE2201|2K23': {
    ct: [
      { qs: [[10, 1], [10, 2]], held: -25, pub: true, topic: 'Asymptotics, divide and conquer' },
      { qs: [[20, 2]], held: -6, pub: false, topic: 'Greedy algorithms' },
    ],
    assign: { total: 0, items: [] },
    lab: false,
  },
  'CSE3217|2K22': {
    ct: [{ qs: [[10, 1], [10, 2]], held: -20, pub: true, topic: 'Wireless transmission, medium access' }],
    assign: { total: 0, items: [] },
    lab: false,
  },
};

// Books for the demo offerings. rosterOf(offering) → [{ roll }].
export function seedDemoBooks(offerings, rosterOf) {
  const books = {};
  offerings.forEach((o) => {
    if (o.status !== 'approved') return;
    const id = bookIdFor(o);
    if (books[id]) return;
    const plan = DEMO_PLANS[id] || (o.archived ? { final: 'published' } : null);
    if (!plan) return;
    const sameBook = offerings.filter((x) => bookIdFor(x) === id && x.status === 'approved');
    const full = { ...plan };
    if (!sameBook.some((x) => x.type !== 'theory')) full.lab = false; // sessional not offered → no lab sheet data
    books[id] = buildDemoBook({ courseId: o.courseId, batchId: o.batchId, session: o.session, year: o.year, term: o.term }, full, rosterOf(o));
  });
  return books;
}
