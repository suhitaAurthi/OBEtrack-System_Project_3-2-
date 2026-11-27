// bookSync.js — what changed in a course book, as [path, value] pairs.
// The server applies exactly these (backend BookPatch), so a theory teacher
// and a lab teacher saving the same course at the same time never undo each
// other's work, and a marks entry sends only the students that changed.
// null under marks / attn / published / info / labels means "remove".

const WHOLE = ['threshold', 'copo', 'cos'];
const MAPS = ['published', 'info', 'labels'];
const SHEET_MAPS = ['marks', 'attn'];

const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

function diffMap(path, a = {}, b = {}, out) {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  keys.forEach((k) => {
    const av = a ? a[k] : undefined;
    const bv = b ? b[k] : undefined;
    if (av === bv) return;
    if (bv === undefined) out.push([[...path, k], null]);
    else if (!same(av, bv)) out.push([[...path, k], bv]);
  });
}

function diffSheet(path, a, b, out) {
  if (a === b) return;
  if (!a || !b) {
    out.push([path, b === undefined ? null : b]);
    return;
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  keys.forEach((k) => {
    if (a[k] === b[k]) return;
    if (SHEET_MAPS.includes(k)) diffMap([...path, k], a[k], b[k], out);
    else if (!same(a[k], b[k])) out.push([[...path, k], b[k] === undefined ? null : b[k]]);
  });
}

export function diffBook(a, b) {
  const out = [];
  if (a === b) return out;
  WHOLE.forEach((k) => {
    if (a[k] !== b[k] && !same(a[k], b[k])) out.push([[k], b[k]]);
  });
  MAPS.forEach((k) => {
    if (a[k] !== b[k]) diffMap([k], a[k], b[k], out);
  });
  if (a.theory !== b.theory) {
    if (!a.theory || !b.theory) out.push([['theory'], b.theory || null]);
    else ['ct', 'assign', 'secA', 'secB'].forEach((s) => diffSheet(['theory', s], a.theory[s], b.theory[s], out));
  }
  if (a.lab !== b.lab) {
    if (!a.lab || !b.lab) out.push([['lab'], b.lab || null]);
    else diffSheet(['lab'], a.lab, b.lab, out);
  }
  return out;
}

// The book as the server stores it (without app-only bookkeeping).
export function bookForServer(book) {
  const { version, updatedAt, updatedBy, stats, studentView, ...rest } = book;
  return rest;
}
