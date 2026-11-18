// StudentContext.js — the signed-in student, provided by StudentPortal.
//
// Screens never receive a roll through navigation params: everything is
// read from this context, so one student can't open another student's
// records by changing a route param. The backend must enforce the same
// rule (take the student from the auth token, never from the request).

import { createContext, useContext, useMemo } from 'react';
import { useAttendance } from './AttendanceContext';
import { useDepartment } from './DepartmentContext';
import { courseResult } from '../utils/results';

export const StudentContext = createContext(null);

export function useStudent() {
  const ctx = useContext(StudentContext);
  if (!ctx) throw new Error('useStudent must be used inside the StudentPortal');
  return ctx;
}

// Results of every enrolled course, recomputed when attendance or a course
// book changes (e.g. a teacher submits a sheet or publishes a class test).
export function useMyResults() {
  const { student, myOfferings } = useStudent();
  const { sessions } = useAttendance();
  const { books, bookFor } = useDepartment();
  return useMemo(
    () =>
      myOfferings.map((o) =>
        courseResult(
          o,
          student.roll,
          sessions.filter((s) => s.offeringId === o.id),
          bookFor(o)
        )
      ),
    // bookFor changes whenever `books` does
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [myOfferings, student.roll, sessions, books]
  );
}

export function useMyResult(offeringId) {
  const results = useMyResults();
  return results.find((r) => r.offering.id === offeringId) || null;
}
