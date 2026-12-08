// attendance.js — rosters, sections, percentages, merging and roll parsing.
// Pure functions only, so the same logic can be ported to the Laravel side.

import {
  ATTENDANCE_RULES,
  BATCHES,
  PERIODS,
  OFFERINGS,
  groupsFor,
  labGroupOfSerial,
  sectionOfSerial,
  serverRolls,
  studentName,
} from '../data/attendanceData';
import { addDays, daysBetween, formatShort, todayISO, weekdayOf } from './dates';

// ─── Roster ────────────────────────────────────────────────────────────────

let rosterCache = {};

// Called when offerings change (a retake student added, a batch edited).
export function clearRosterCache() {
  rosterCache = {};
}

// Everyone enrolled in a course (the whole batch + retake students). Each
// student carries their section (A/B) and lab group (A1/A2/B1/B2).
export function getRoster(offering) {
  if (rosterCache[offering.id]) return rosterCache[offering.id];
  const batch = BATCHES.find((b) => b.id === offering.batchId);
  const list = [];
  // online: the batch's real students; offline: serials 1…size of the demo
  const real = serverRolls(offering.batchId);
  const rolls = real || Array.from({ length: batch ? batch.size : 0 }, (_, i) => `${batch.rollPrefix}${String(i + 1).padStart(3, '0')}`);
  rolls.forEach((roll) => {
    const s = Number(roll.slice(-3));
    list.push({
      roll,
      serial: s,
      name: studentName(roll),
      retake: false,
      label: String(s).padStart(3, '0'),
      section: sectionOfSerial(s),
      labGroup: labGroupOfSerial(s),
    });
  });
  (offering.extraRolls || []).forEach((roll) => {
    const serial = Number(roll.slice(-3));
    list.push({
      roll,
      serial,
      name: studentName(roll),
      retake: true,
      label: `${roll.slice(0, 2)}-${roll.slice(-3)}`,
      section: sectionOfSerial(serial),
      labGroup: labGroupOfSerial(serial),
    });
  });
  rosterCache[offering.id] = list;
  return list;
}

export function inGroup(student, group) {
  return !group || group === 'ALL' || student.section === group || student.labGroup === group;
}

// Students of one section or lab group — this is the attendance sheet.
export function getGroupRoster(offering, group) {
  return getRoster(offering).filter((st) => inGroup(st, group));
}

export function groupLabel(group) {
  if (!group || group === 'ALL') return 'Whole batch';
  if (group.length === 1) return `Section ${group}`;
  return `Lab group ${group}`;
}

export function shortGroup(group) {
  if (!group || group === 'ALL') return 'All';
  return group.length === 1 ? `Sec ${group}` : group;
}

export function groupSizes(offering) {
  return groupsFor(offering).map((g) => ({ group: g, count: getGroupRoster(offering, g).length }));
}

export function offeringSubtitle(offering) {
  const batch = BATCHES.find((b) => b.id === offering.batchId);
  return `${offering.batchId} · ${batch ? batch.yearLabel : ''} · ${getRoster(offering).length} students`;
}

// Do two groups share students? (A overlaps A1 and A2; B1 doesn't overlap A.)
export function groupsOverlap(g1, g2) {
  if (!g1 || !g2 || g1 === 'ALL' || g2 === 'ALL' || g1 === g2) return true;
  return g1[0] === g2[0] && (g1.length === 1 || g2.length === 1);
}

export function periodRange(period, length = 1) {
  const first = PERIODS.find((p) => p.no === period);
  const last = PERIODS.find((p) => p.no === period + length - 1) || first;
  if (!first) return '';
  return `${first.start}–${last.end}`;
}

export function periodLabel(period, length = 1) {
  const nos = length > 1 ? `P${period}–${period + length - 1}` : `P${period}`;
  return `${nos} · ${periodRange(period, length)}`;
}

export function periodsOverlap(a, b) {
  const aEnd = a.period + (a.length || 1) - 1;
  const bEnd = b.period + (b.length || 1) - 1;
  return a.period <= bEnd && b.period <= aEnd;
}

// ─── Session status ────────────────────────────────────────────────────────

export function isLocked(session) {
  return daysBetween(session.date, todayISO()) > ATTENDANCE_RULES.editWindowDays;
}

// 'taken' | 'draft' | 'pending' (past/today, not taken) | 'scheduled' (future)
export function sessionStatus(session, drafts = {}) {
  if (session.records) return drafts[session.id] ? 'draft' : 'taken';
  if (drafts[session.id]) return 'draft';
  return session.date > todayISO() ? 'scheduled' : 'pending';
}

export function countRecords(records) {
  const c = { P: 0, A: 0, L: 0 };
  if (!records) return c;
  Object.values(records).forEach((v) => {
    c[v] = (c[v] || 0) + 1;
  });
  return c;
}

export const isPresent = (v) => v === 'P' || (v === 'L' && ATTENDANCE_RULES.lateCountsAsPresent);

// ─── Per-student stats (merged across sections) ───────────────────────────

export function attendanceStatus(pct, total) {
  if (!total) return 'none';
  if (pct < ATTENDANCE_RULES.eligiblePct) return 'risk';
  if (pct < ATTENDANCE_RULES.warnPct) return 'warn';
  return 'ok';
}

// A student's total = the submitted classes of THEIR section / lab group.
// Section A's sheet and Section B's sheet together give the whole batch,
// so the course record is the merge of both. Weight lets a double period
// count as 2.
export function computeStudentStats(roster, sessions) {
  const taken = sessions.filter((s) => s.records);
  const stats = {};
  roster.forEach((st) => {
    let attended = 0;
    let total = 0;
    let late = 0;
    taken.forEach((s) => {
      if (!inGroup(st, s.group)) return;
      const w = s.weight || 1;
      total += w;
      const v = s.records[st.roll];
      if (isPresent(v)) attended += w;
      if (v === 'L') late += 1;
    });
    const pct = total ? Math.round((attended / total) * 1000) / 10 : 0;
    stats[st.roll] = { attended, total, late, pct, status: attendanceStatus(pct, total) };
  });
  return stats;
}

export function summarizeOffering(offering, sessions) {
  const roster = getRoster(offering);
  const stats = computeStudentStats(roster, sessions);
  const values = Object.values(stats).filter((s) => s.total);
  const days = buildMergedDays(offering, sessions).filter((d) => d.takenGroups.length).length;
  const avg = values.length ? Math.round(values.reduce((a, s) => a + s.pct, 0) / values.length) : 0;
  return {
    roster,
    stats,
    held: days,
    avg,
    risk: values.filter((s) => s.status === 'risk').length,
    warn: values.filter((s) => s.status === 'warn').length,
  };
}

// Classes a student must attend in a row to get back to `target` %.
export function classesNeeded(attended, total, target = ATTENDANCE_RULES.eligiblePct) {
  const t = target / 100;
  if (!total || attended / total >= t) return 0;
  return Math.ceil((t * total - attended) / (1 - t));
}

// ─── Merging sections ──────────────────────────────────────────────────────
// Theory: Section A and Section B classes on the same date are one merged
// class day. Labs: the four groups usually meet on different weekdays, so
// A1 + A2 + B1 + B2 in the same week are one merged lab.

export function mergeKey(offering, date) {
  if (offering.type !== 'lab') return date;
  return addDays(date, -weekdayOf(date)); // week starting Sunday
}

export function mergeLabel(offering, key) {
  if (offering.type !== 'lab') return formatShort(key);
  return `Week of ${formatShort(key)}`;
}

export function buildMergedDays(offering, sessions, drafts = {}) {
  const groups = groupsFor(offering);
  const roster = getRoster(offering);
  const buckets = {};
  sessions.forEach((s) => {
    const key = mergeKey(offering, s.date);
    if (!buckets[key]) buckets[key] = [];
    buckets[key].push(s);
  });

  return Object.keys(buckets)
    .sort((a, b) => (a < b ? 1 : -1))
    .map((key) => {
      const list = buckets[key].sort((a, b) => (a.date === b.date ? a.period - b.period : a.date < b.date ? -1 : 1));
      const perGroup = {};
      groups.forEach((g) => {
        perGroup[g] = list.filter((s) => s.group === g);
      });
      // The merged sheet uses each group's latest submitted class in the bucket.
      const merged = {};
      const takenGroups = [];
      groups.forEach((g) => {
        const taken = perGroup[g].filter((s) => s.records);
        const last = taken[taken.length - 1];
        if (!last) return;
        takenGroups.push(g);
        roster.forEach((st) => {
          if (inGroup(st, g) && last.records[st.roll]) merged[st.roll] = last.records[st.roll];
        });
      });
      const covered = roster.filter((st) => takenGroups.some((g) => inGroup(st, g))).length;
      const c = countRecords(merged);
      const missing = groups.filter((g) => perGroup[g].length === 0);
      const statuses = list.map((s) => sessionStatus(s, drafts));
      return {
        key,
        label: mergeLabel(offering, key),
        sessions: list,
        perGroup,
        groups,
        merged,
        takenGroups,
        missing,
        covered,
        total: roster.length,
        present: c.P + c.L,
        absent: c.A,
        complete: takenGroups.length === groups.length,
        hasPending: statuses.some((x) => x === 'pending' || x === 'draft'),
        future: list.every((s) => s.date > todayISO()),
      };
    });
}

// ─── Quick entry parsing ───────────────────────────────────────────────────
// Accepts "5, 12 40-43 2107088 121". Short numbers are serials (5 → 2207005),
// 7-digit numbers are full rolls (for retake students). Only students on
// the given roster (this section's sheet) are matched.

export function parseRollList(text, roster) {
  const bySerial = {};
  const byRoll = {};
  roster.forEach((st) => {
    byRoll[st.roll] = st;
    if (!st.retake) bySerial[st.serial] = st;
  });

  const matched = new Set();
  const unknown = [];
  const tokens = text.split(/[\s,;]+/).map((t) => t.trim()).filter(Boolean);
  const resolve = (num) => (num.length >= 7 ? byRoll[num] : bySerial[Number(num)]);

  tokens.forEach((tok) => {
    const range = tok.match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if (range) {
      const [a, b] = [Number(range[1].slice(-3)), Number(range[2].slice(-3))];
      const [lo, hi] = a <= b ? [a, b] : [b, a];
      let any = false;
      for (let s = lo; s <= hi; s += 1) {
        if (bySerial[s]) {
          matched.add(bySerial[s].roll);
          any = true;
        }
      }
      if (!any) unknown.push(tok);
      return;
    }
    if (/^\d+$/.test(tok)) {
      const st = resolve(tok);
      if (st) matched.add(st.roll);
      else unknown.push(tok);
      return;
    }
    unknown.push(tok);
  });

  return { matched, unknown };
}

// ─── Clash / duplicate checks for a new class day ─────────────────────────

export function checkNewSession({ offering, group, date, period, length }, allSessions) {
  const errors = [];
  const warnings = [];
  const candidate = { period, length };

  allSessions.forEach((s) => {
    if (s.date !== date || !periodsOverlap(s, candidate)) return;
    if (s.offeringId === offering.id) {
      if (groupsOverlap(s.group, group)) {
        errors.push(`${groupLabel(group)} already has a class of this course at ${periodLabel(s.period, s.length)}.`);
      }
      return; // the other section in parallel is fine
    }
    const other = OFFERINGS.find((o) => o.id === s.offeringId);
    if (other && other.batchId === offering.batchId && groupsOverlap(s.group, group)) {
      warnings.push(`${other.code} already has ${offering.batchId} ${groupLabel(s.group)} at ${periodLabel(s.period, s.length)}.`);
    }
  });

  const back = daysBetween(date, todayISO());
  if (back > ATTENDANCE_RULES.editWindowDays) {
    errors.push(
      `Class days older than ${ATTENDANCE_RULES.editWindowDays} days can't be added from the app. Ask the department office.`
    );
  }
  return { errors, warnings };
}

// ─── CSV export (merged whole-batch sheet) ─────────────────────────────────

export function buildCsv(offering, roster, sessions) {
  const days = buildMergedDays(offering, sessions)
    .filter((d) => d.takenGroups.length)
    .reverse();
  const stats = computeStudentStats(roster, sessions);
  const header = ['Roll', 'Name', 'Section', 'Lab group', ...days.map((d) => d.key), 'Attended', 'Total', '%'];
  const rows = roster.map((st) => [
    st.roll,
    st.name,
    st.section,
    st.labGroup,
    ...days.map((d) => d.merged[st.roll] || '-'),
    stats[st.roll].attended,
    stats[st.roll].total,
    stats[st.roll].pct,
  ]);
  return [`${offering.code} ${offering.title} — ${offeringSubtitle(offering)}`, header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
