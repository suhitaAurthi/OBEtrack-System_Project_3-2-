// alerts.js — automatic attendance alerts, offline version. The server does
// the same in backend/app/Services/AttendanceAlerts.php.
//
// After every submitted sheet each student's % in the course is recomputed.
// A student whose level gets worse — ok → warn (below 65%) or → risk (below
// 60%) — gets one automatic warning; nothing more until the level changes,
// and nothing before ALERT_MIN_CLASSES classes. Recovering resets silently.
import { ATTENDANCE_RULES } from '../data/attendanceData';
import { computeStudentStats, getRoster } from './attendance';

export const ALERT_MIN_CLASSES = 3;
const RANK = { ok: 0, warn: 1, risk: 2 };

// → { warnings: [{ level, rolls }], levels: { roll: level } }
export function runAlerts(offering, sessions, previous = {}) {
  const stats = computeStudentStats(getRoster(offering), sessions.filter((s) => s.offeringId === offering.id));
  const levels = { ...previous };
  const newly = { warn: [], risk: [] };
  Object.keys(stats).forEach((roll) => {
    const st = stats[roll];
    if (st.total < ALERT_MIN_CLASSES) return;
    const level = st.status === 'none' ? 'ok' : st.status;
    const prev = previous[roll] || 'ok';
    if (level === prev) return;
    if (RANK[level] > RANK[prev]) newly[level].push(roll);
    levels[roll] = level;
  });
  return {
    warnings: ['warn', 'risk'].filter((l) => newly[l].length).map((level) => ({ level, rolls: newly[level] })),
    levels,
  };
}

export const alertText = (level) =>
  level === 'risk'
    ? `below ${ATTENDANCE_RULES.eligiblePct}% — not eligible for the term final`
    : `below ${ATTENDANCE_RULES.warnPct}%`;
