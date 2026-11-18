// obe.js — the CO / PO attainment engine.
//
// A line-by-line port of the department's "CO-PO_Attainment.xlsx" workbook,
// so the numbers in the app are the numbers the workbook would show for the
// same input. Pure functions only (no React, no storage): the same code can
// run on the Laravel side later.
//
// Workbook sheet        → function here
//   CourseProfile       → book.cos (statement, Bloom levels, PLO assessed)
//   COPOMap             → book.copo  + poWeights()
//   CT                  → weightedSheet(book.ct, 3 groups)
//   Attn_Assign         → weightedSheet(book.assign, 3 groups) + attendance marks
//   SectionA / SectionB → sectionSheet(book.secA) / sectionSheet(book.secB)
//   LabActivity         → labSheet(labBook)
//   COCalc (+Unnorm)    → computeCourse().students[i].theory / tl / unnorm
//   COAttainment        → computeCourse().co.<variant>
//   POCalc / POCalcMax  → computeCourse().po / poMax
//   Charts              → computeCourse().charts
//
// Where the workbook has a slip that only shows in rare cases (CO6 left out of
// some column totals, a LOOKUP over an unsorted list for students who answer
// fewer than three questions, averages taken over the 125 template rows
// instead of the real class size) the engine implements what the sheet clearly
// intends. Those places are marked "INTENT:" below.

export const CO_COUNT = 6;
export const PO_COUNT = 12;
export const MAX_STUDENTS = 125; // rows 32..156 of the workbook
export const QUESTION_MARKS = 35; // each term-final question
export const QUESTIONS_TO_ANSWER = 3; // out of 4 per section
export const PARTS_PER_QUESTION = 4; // (a) (b) (c) (d)
export const DEFAULT_THRESHOLD = 55;

// COAttainment!B136:H137
export const LEVELS = [
  { min: 0, label: '<KPI' },
  { min: 55, label: 'Lev:1' },
  { min: 65, label: 'Lev:2' },
  { min: 75, label: 'Lev:3' },
  { min: 85, label: 'Lev:4' },
  { min: 95, label: 'Lev:5' },
  { min: 100, label: 'Lev:6' },
];

// COCalc!BM9:BN19 — theory course out of 300.
export const THEORY_GRADES = [
  [0, 'F'], [119, 'D'], [134, 'C'], [149, 'C+'], [164, 'B-'], [179, 'B'],
  [194, 'B+'], [209, 'A-'], [224, 'A'], [239, 'A+'], [300, 'A+'],
];
// LabActivity!AT31:AU41 — sessional out of 100.
export const LAB_GRADES = [
  [0, 'F'], [40, 'D'], [45, 'C'], [50, 'C+'], [55, 'B-'], [60, 'B'],
  [65, 'B+'], [70, 'A-'], [75, 'A'], [80, 'A+'], [100, 'A+'],
];

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const sum = (a) => a.reduce((s, v) => s + num(v), 0);
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const zeros = (n) => Array.from({ length: n }, () => 0);
export const grid = (rows, cols) => Array.from({ length: rows }, () => zeros(cols));

// VLOOKUP / HLOOKUP with range_lookup = TRUE: last row whose key <= value.
function lookup(table, value) {
  let out = table[0][1];
  for (let i = 0; i < table.length; i += 1) {
    if (value >= table[i][0]) out = table[i][1];
  }
  return out;
}

export function levelFor(pct) {
  if (pct == null) return '--';
  return lookup(LEVELS.map((l) => [l.min, l.label]), pct);
}

// ─── Empty books ───────────────────────────────────────────────────────────

export function emptyTheoryBook() {
  return {
    kind: 'theory',
    threshold: DEFAULT_THRESHOLD,
    cos: [], // [{ no, text, levels: ['C3', ...] }]
    copo: grid(CO_COUNT, PO_COUNT), // 1 where the CO is mapped to the PO
    // CT sheet: 3 class tests × Q1..Q3. total = "CO mapped CT marks out of 60".
    ct: { alloc: grid(CO_COUNT, 9), total: 60, eqWt: true, manualWt: [20, 20, 20], marks: {} },
    // Attn_Assign sheet: total = assignment marks out of 30 (0 = no assignment),
    // attendance + performance is then out of 30 − total.
    assign: { alloc: grid(CO_COUNT, 9), total: 0, eqWt: false, manualWt: [0, 0, 0], marks: {}, attn: {} },
    secA: { alloc: grid(CO_COUNT, 16), marks: {} },
    secB: { alloc: grid(CO_COUNT, 16), marks: {} },
  };
}

export function emptyLabBook() {
  return {
    kind: 'lab',
    threshold: DEFAULT_THRESHOLD,
    cos: [],
    copo: grid(CO_COUNT, PO_COUNT),
    attnMax: 10, // LabActivity!B5
    quizMax: 20, // C5
    vivaMax: 20, // D5
    otherMax: 50, // AB7 "Other activity measured in"
    coMapped: 50, // AB8 "CO mapped activity marks out of 50"
    eqWt: false, // AB9
    manualWt: [5, 20, 10, 15, 0], // E16, H16, K16, N16, Q16
    alloc: grid(CO_COUNT, 15), // 5 activities × Q1..Q3
    marks: {}, // roll → { attn, quiz, viva, other, act: [15] }
  };
}

// ─── CT / Assignment / Lab activity: a sheet of weighted groups ────────────
// cfg = { alloc[6][groups*3], total, eqWt, manualWt[groups] }
export function weightedSheet(cfg, groups, per = 3) {
  const cols = groups * per;
  const alloc = cfg.alloc;
  const colTotal = zeros(cols).map((_, c) => sum(alloc.map((row) => row[c]))); // INTENT: CO6 included
  const groupTotal = zeros(groups).map((_, g) => sum(colTotal.slice(g * per, g * per + per)));
  const coRawTotal = alloc.map((row) => sum(row)); // K6 / L6 / U6
  const taken = groupTotal.filter((t) => t > 0).length; // Q5
  const total = num(cfg.total);
  const eqWtVal = groupTotal.map((t) => (t > 0 && taken ? total / taken : 0)); // row 15
  const manual = zeros(groups).map((_, g) => num((cfg.manualWt || [])[g])); // row 16
  const weight = groupTotal.map((t, g) => (cfg.eqWt ? eqWtVal[g] : manual[g]));
  const factor = groupTotal.map((t, g) => (t > 0 ? weight[g] / t : 0)); // row 14
  const scaled = alloc.map((row) => row.map((v, c) => num(v) * factor[Math.floor(c / per)])); // rows 21-26
  const coTotal = scaled.map((row) => round2(sum(row))); // K21 / L21 / U21
  // "CO wise multiplication factor": scaled / allocated, 0 where nothing allocated.
  const mult = alloc.map((row) => row.map((v, c) => (num(v) > 0 ? factor[Math.floor(c / per)] : 0)));
  const scaledTotal = sum(coTotal); // K27
  const manualSum = sum(manual);
  const checks = [];
  // (only once something is allocated: an unused sheet isn't a mistake)
  if (taken > 0 && !cfg.eqWt && total > 0 && Math.abs(manualSum - total) > 1e-9) checks.push(`Manual weights add up to ${round2(manualSum)}; they should add up to ${total}.`);
  if (taken > 0 && Math.abs(scaledTotal - total) > 0.011) checks.push(`CO-mapped marks come to ${round2(scaledTotal)}; they should be ${total}.`);
  return { groups, per, cols, colTotal, groupTotal, coRawTotal, rawTotal: sum(coRawTotal), taken, weight, factor, scaled, coTotal, mult, scaledTotal, checks };
}

// One student's row on a weighted sheet. marks = [cols] (null = not entered).
export function weightedRow(sheet, alloc, marks) {
  const m = marks || [];
  const coRaw = zeros(CO_COUNT);
  const coScaled = zeros(CO_COUNT);
  for (let co = 0; co < CO_COUNT; co += 1) {
    for (let c = 0; c < sheet.cols; c += 1) {
      if (num(alloc[co][c]) > 0) coRaw[co] += num(m[c]); // SUMIF(alloc row, ">0", marks)
      coScaled[co] += num(m[c]) * sheet.mult[co][c]; // SUMPRODUCT(marks, mult row)
    }
  }
  const groupRaw = zeros(sheet.groups).map((_, g) => sum(m.slice(g * sheet.per, g * sheet.per + sheet.per)));
  return { coRaw, coScaled, groupRaw, raw: sum(m), entered: m.some((v) => v != null) };
}

// ─── Term final: Section A / Section B ─────────────────────────────────────
// 4 questions × 4 parts; a student answers any 3. The marks a CO is "out of"
// for one student depend on which questions that student answered.

const TRIPLES = [[1, 2, 3], [0, 2, 3], [0, 1, 3], [0, 1, 2]]; // AD..AG: "2,3,4" "1,3,4" "1,2,4" "1,2,3"
const PAIRS = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]; // AT..AY
const SINGLES = [[0], [1], [2], [3]]; // AZ..BC

export function sectionSheet(cfg) {
  const alloc = cfg.alloc;
  const P = PARTS_PER_QUESTION;
  // qCo[q][co] = marks of CO in question q
  const qCo = [0, 1, 2, 3].map((q) => alloc.map((row) => sum(row.slice(q * P, q * P + P))));
  const qTotal = qCo.map((v) => sum(v)); // E11, J11, O11, T11 (INTENT: CO6 included)
  const comboCo = (qs) => zeros(CO_COUNT).map((_, co) => sum(qs.map((q) => qCo[q][co])));
  const comboTotal = (qs) => sum(qs.map((q) => qTotal[q]));
  const unit = (qs) => {
    const t = comboTotal(qs);
    return comboCo(qs).map((v) => (t ? v / t : 0));
  };
  const dist2 = (a, b) => sum(a.map((v, i) => (v - b[i]) ** 2)); // SUMXMY2
  const hasAlloc = sum(qTotal) > 0;
  const measured = zeros(CO_COUNT).map((_, co) => (sum(qCo.map((v) => v[co])) > 0 ? 1 : 0)); // BE4:BE9
  const nMeasured = sum(measured);

  // Nobody answered anything ("None"): the 3-question set whose CO mix is
  // closest to an even spread over the measured COs (BG1:BM2).
  let defaultTriple = TRIPLES[3];
  if (hasAlloc && nMeasured) {
    const even = measured.map((v) => v / nMeasured);
    let best = Infinity;
    TRIPLES.forEach((t) => {
      if (!comboTotal(t)) return;
      const d = Math.sqrt(dist2(even, unit(t)));
      if (d < best - 1e-12) { best = d; defaultTriple = t; }
    });
  }

  // Fewer than 3 answered: fill up with the unanswered question(s) whose CO
  // mix is closest to what the student did answer (rows 16-101).
  // INTENT: exact match of the complement; a zero distance is a valid best.
  const complement = (answered) => {
    const pool = (answered.length === 2 ? SINGLES : PAIRS).filter((c) => c.every((q) => !answered.includes(q)));
    const base = unit(answered);
    let best = Infinity;
    let pick = pool[0];
    pool.forEach((c) => {
      const d = dist2(base, unit(c));
      if (d < best - 1e-12) { best = d; pick = c; }
    });
    return pick;
  };

  const distributionFor = (answered) => {
    if (!hasAlloc) return zeros(CO_COUNT);
    if (answered.length === 3) return comboCo(answered);
    if (answered.length === 0) return comboCo(defaultTriple);
    if (answered.length < 3) return comboCo([...answered, ...complement(answered)]);
    return comboCo(answered); // 4 answered — flagged by sectionRow
  };

  const checks = [];
  qTotal.forEach((t, q) => {
    if (t && t !== QUESTION_MARKS) checks.push(`Question ${q + 1} adds up to ${round2(t)}; it should be ${QUESTION_MARKS}.`);
  });
  return { alloc, qCo, qTotal, hasAlloc, measured, defaultTriple, distributionFor, checks };
}

// One student's row. marks = [16] (null = not entered).
export function sectionRow(sheet, marks) {
  const m = marks || [];
  const P = PARTS_PER_QUESTION;
  const qSum = [0, 1, 2, 3].map((q) => sum(m.slice(q * P, q * P + P))); // AC17:AF17
  let answered = [0, 1, 2, 3].filter((q) => qSum[q] > 0);
  let counted = m;
  let tooMany = false;
  if (answered.length > QUESTIONS_TO_ANSWER) {
    // The workbook shows an error here. Count the best three and tell the teacher.
    tooMany = true;
    answered = [...answered].sort((a, b) => qSum[b] - qSum[a]).slice(0, QUESTIONS_TO_ANSWER).sort();
    counted = m.map((v, i) => (answered.includes(Math.floor(i / P)) ? v : 0));
  }
  const coObt = zeros(CO_COUNT).map((_, co) => sum(counted.filter((v, c) => num(sheet.alloc[co][c]) > 0))); // V17:AA17
  return { qSum, answered, tooMany, coObt, coDist: sheet.distributionFor(answered), raw: sum(counted), entered: m.some((v) => v != null) };
}

// ─── Lab activity sheet ────────────────────────────────────────────────────

export function labSheet(lab) {
  const sheet = weightedSheet({ alloc: lab.alloc, total: lab.coMapped, eqWt: lab.eqWt, manualWt: lab.manualWt }, 5);
  const otherRemaining = 50 - num(lab.coMapped); // AB6
  const otherFactor = num(lab.otherMax) ? otherRemaining / num(lab.otherMax) : 0; // T14
  const fixed = num(lab.attnMax) + num(lab.quizMax) + num(lab.vivaMax);
  const checks = [...sheet.checks];
  if (Math.abs(otherRemaining + sheet.scaledTotal - 50) > 0.011 && sheet.taken) checks.push(`Activity + other marks come to ${round2(otherRemaining + sheet.scaledTotal)}; they should be 50.`);
  return { ...sheet, otherRemaining, otherFactor, fixed, fullMarks: fixed + 50, measured: sheet.coTotal.map((t) => (t > 0 ? 1 : 0)), checks };
}

export function labRow(sheet, lab, entry) {
  const e = entry || {};
  const r = weightedRow(sheet, lab.alloc, e.act);
  const otherScaled = num(e.other) * sheet.otherFactor; // U32
  const att = r.coScaled.map((v, co) => (sheet.coTotal[co] ? v / sheet.coTotal[co] : 0)); // AK32:AP32
  const total = num(e.attn) + num(e.quiz) + num(e.viva) + otherScaled + sum(r.coScaled); // AQ32
  const entered = r.entered || ['attn', 'quiz', 'viva', 'other'].some((k) => e[k] != null);
  return { ...r, otherScaled, att, total, grade: entered ? lookup(LAB_GRADES, Math.ceil(total)) : null, entered };
}

// ─── CO → PO weights (COPOMap) ─────────────────────────────────────────────
// raw[co][po]  = mapping × "CO measured"            (B13:M18 …)
// norm[co][po] = raw / number of measured COs on PO  (P13:AA18 …)
export function poWeights(copo, measured) {
  const raw = copo.map((row, co) => row.map((v) => num(v) * (measured[co] ? 1 : 0)));
  const colSum = zeros(PO_COUNT).map((_, po) => sum(raw.map((row) => row[po])));
  const norm = raw.map((row) => row.map((v, po) => (v ? v / colSum[po] : 0)));
  return { raw, norm, mapped: colSum.map((s) => s > 0) };
}

const mmult = (rowVec, weights, po) => sum(rowVec.map((v, co) => num(v) * weights[co][po]));

// ─── The whole course ──────────────────────────────────────────────────────
// roster: [{ roll, name }]   theory / lab: books (either may be null)
export function computeCourse({ roster, theory, lab }) {
  const base = theory || lab;
  const threshold = num(base && base.threshold) || DEFAULT_THRESHOLD;
  const copo = (base && base.copo) || grid(CO_COUNT, PO_COUNT);
  const n = roster.length;

  const ct = theory ? weightedSheet(theory.ct, 3) : null;
  const asg = theory ? weightedSheet(theory.assign, 3) : null;
  const secA = theory ? sectionSheet(theory.secA) : null;
  const secB = theory ? sectionSheet(theory.secB) : null;
  const labS = lab ? labSheet(lab) : null;
  const attnMax = theory ? 30 - num(theory.assign.total) : 0; // Attn_Assign!B5

  const students = roster.map((st) => {
    const roll = st.roll;
    const out = { roll, name: st.name };
    if (theory) {
      const c = weightedRow(ct, theory.ct.alloc, theory.ct.marks[roll]);
      const a = weightedRow(asg, theory.assign.alloc, theory.assign.marks[roll]);
      const A = sectionRow(secA, theory.secA.marks[roll]);
      const B = sectionRow(secB, theory.secB.marks[roll]);
      const attn = theory.assign.attn[roll];
      const obt = zeros(CO_COUNT).map((_, co) => A.coObt[co] + B.coObt[co] + c.coScaled[co] + a.coScaled[co]); // COCalc AI:AN
      const dist = zeros(CO_COUNT).map((_, co) => A.coDist[co] + B.coDist[co] + ct.coTotal[co] + asg.coTotal[co]); // AO:AT
      const total = num(attn) + sum(obt); // BJ
      const entered = c.entered || a.entered || A.entered || B.entered || attn != null;
      out.ct = c; out.assign = a; out.secA = A; out.secB = B; out.attn = attn == null ? null : attn;
      out.theory = { obt, dist, att: obt.map((v, co) => (dist[co] ? v / dist[co] : 0)), total, grade: entered ? lookup(THEORY_GRADES, total) : null, entered };
    }
    if (lab) out.lab = labRow(labS, lab, lab.marks[roll]);
    // Theory + Lab (COCalc BP:CH) and the "unnormalised lab" variant.
    const tObt = out.theory ? out.theory.obt : zeros(CO_COUNT);
    const tDist = out.theory ? out.theory.dist : zeros(CO_COUNT);
    const lScaled = out.lab ? out.lab.coScaled : zeros(CO_COUNT);
    const lRaw = out.lab ? out.lab.coRaw : zeros(CO_COUNT);
    out.tl = { att: tObt.map((v, co) => { const d = tDist[co] + (labS ? labS.coTotal[co] : 0); return d ? (v + lScaled[co]) / d : 0; }) };
    out.unnorm = { att: tObt.map((v, co) => { const d = tDist[co] + (labS ? labS.coRawTotal[co] : 0); return d ? (v + lRaw[co]) / d : 0; }) };
    return out;
  });

  // "CO measured" flags (COCalc AI4:AN4, LabActivity AK29:AP29, COPOMap P:R).
  const mTheory = zeros(CO_COUNT).map((_, co) => (theory && students.some((s) => s.theory.dist[co] > 0) ? 1 : 0));
  const mLab = labS ? labS.measured : zeros(CO_COUNT);
  const mBoth = mTheory.map((v, co) => Math.min(v + mLab[co], 1));
  // Equal-weight variant (COAttainment BZ:CE): theory% and lab% averaged over
  // whichever of the two measure the CO.
  const wT = mTheory.map((v, co) => (v + mLab[co] ? v / (v + mLab[co]) : 0));
  const wL = mLab.map((v, co) => (v + mTheory[co] ? v / (v + mTheory[co]) : 0));
  students.forEach((s) => {
    const t = s.theory ? s.theory.att : zeros(CO_COUNT);
    const l = s.lab ? s.lab.att : zeros(CO_COUNT);
    s.eqwt = { att: t.map((v, co) => v * wT[co] + l[co] * wL[co]) };
  });

  // COAttainment: one block per variant.
  const variant = (pick, measured) => {
    const pct = students.map((s) => pick(s).map((v) => v * 100));
    // (a hair of tolerance: 55% must count as 55% however the sums were added up)
    const achieved = pct.map((row) => row.map((v) => (v >= threshold - 1e-9 ? 1 : 0))); // binary block
    const per = zeros(CO_COUNT).map((_, co) => {
      if (!measured[co] || !n) return { measured: false, avg: null, count: null, pct: null, level: '--' };
      const count = sum(achieved.map((row) => row[co]));
      const p = (count / n) * 100;
      return { measured: true, avg: sum(pct.map((row) => row[co])) / n, count, pct: p, level: levelFor(p) }; // INTENT: average over the real class
    });
    return { pct, achieved, per };
  };
  const co = {
    theory: variant((s) => (s.theory ? s.theory.att : zeros(CO_COUNT)), mTheory),
    lab: variant((s) => (s.lab ? s.lab.att : zeros(CO_COUNT)), mLab),
    tl: variant((s) => s.tl.att, mBoth),
    unnorm: variant((s) => s.unnorm.att, mBoth),
    eqwt: variant((s) => s.eqwt.att, mBoth),
  };

  // POCalc (weighted average of CO attainment) and POCalcMax (a PO is achieved
  // as soon as one of its measured COs is achieved).
  const W = { theory: poWeights(copo, mTheory), lab: poWeights(copo, mLab), tl: poWeights(copo, mBoth) };
  const summarise = (rows, w, test) => zeros(PO_COUNT).map((_, po) => {
    if (!w.mapped[po] || !n) return { measured: false, count: null, pct: null, level: '--' };
    const count = rows.filter((row) => test(row[po])).length;
    const p = (count / n) * 100;
    return { measured: true, count, pct: p, level: levelFor(p) };
  });
  const poBlock = (pick, w) => {
    const value = students.map((s) => zeros(PO_COUNT).map((_, po) => mmult(pick(s), w.norm, po)));
    return { value, per: summarise(value, w, (v) => v >= threshold / 100 - 1e-11) };
  };
  const poMaxBlock = (key, w) => {
    const value = co[key].achieved.map((row) => zeros(PO_COUNT).map((_, po) => Math.min(mmult(row, w.raw, po), 1)));
    return { value, per: summarise(value, w, (v) => v === 1) };
  };
  const po = {
    theory: poBlock((s) => (s.theory ? s.theory.att : zeros(CO_COUNT)), W.theory),
    lab: poBlock((s) => (s.lab ? s.lab.att : zeros(CO_COUNT)), W.lab),
    tl: poBlock((s) => s.tl.att, W.tl),
  };
  const poMax = {
    theory: poMaxBlock('theory', W.theory),
    lab: poMaxBlock('lab', W.lab),
    tl: poMaxBlock('tl', W.tl),
    unnorm: poMaxBlock('unnorm', W.tl),
    eqwt: poMaxBlock('eqwt', W.tl),
  };

  // Charts sheet: % of students who achieved each CO / PO.
  const pctOf = (per) => per.map((p) => (p.pct == null ? 0 : p.pct));
  const charts = {
    co: { achieved: pctOf(co.tl.per), unnorm: pctOf(co.unnorm.per), eqwt: pctOf(co.eqwt.per) },
    po: { achieved: pctOf(poMax.tl.per), unnorm: pctOf(poMax.unnorm.per), eqwt: pctOf(poMax.eqwt.per) },
  };

  const checks = [];
  if (ct) ct.checks.forEach((m) => checks.push({ sheet: 'ct', message: m }));
  if (asg) asg.checks.forEach((m) => checks.push({ sheet: 'assign', message: m }));
  if (secA) secA.checks.forEach((m) => checks.push({ sheet: 'secA', message: `Section A: ${m}` }));
  if (secB) secB.checks.forEach((m) => checks.push({ sheet: 'secB', message: `Section B: ${m}` }));
  if (labS) labS.checks.forEach((m) => checks.push({ sheet: 'lab', message: m }));
  students.forEach((s) => {
    ['secA', 'secB'].forEach((k) => {
      if (s[k] && s[k].tooMany) checks.push({ sheet: k, roll: s.roll, message: `${s.roll} has marks in all 4 questions of Section ${k === 'secA' ? 'A' : 'B'}; the best 3 are counted.` });
    });
  });

  return { n, threshold, copo, sheets: { ct, assign: asg, secA, secB, lab: labS }, attnMax, students, measured: { theory: mTheory, lab: mLab, tl: mBoth }, weights: W, co, po, poMax, charts, checks };
}

// ─── PEO attainment ────────────────────────────────────────────────────────
// The workbook stops at POs. The curriculum (Section 13) maps every PO to one
// or two PEOs, so a PEO's figure is the mean of the POs mapped to it that the
// course actually measures. peoOfPo[po] = [PEO numbers].
export function peoFromPo(poPct, measured, peoOfPo, peoCount = 4) {
  return Array.from({ length: peoCount }, (_, i) => {
    const mine = poPct.filter((_, po) => measured[po] && (peoOfPo[po] || []).includes(i + 1));
    return mine.length ? sum(mine) / mine.length : null;
  });
}

// One student's own picture: CO %, PO % (POCalc) for the chosen variant.
export function studentAttainment(result, roll, key = 'tl') {
  const i = result.students.findIndex((s) => s.roll === roll);
  if (i < 0) return null;
  const poKey = key === 'unnorm' || key === 'eqwt' ? 'tl' : key;
  return {
    co: result.co[key].pct[i],
    coMeasured: result.co[key].per.map((p) => p.measured),
    po: result.po[poKey].value[i].map((v) => v * 100),
    poMeasured: result.po[poKey].per.map((p) => p.measured),
    student: result.students[i],
  };
}

// Input guard used by the marks-entry screens: a mark can't exceed what the
// question carries (the workbook's data-validation rule).
export function maxForColumn(alloc, col) {
  return sum(alloc.map((row) => row[col]));
}
