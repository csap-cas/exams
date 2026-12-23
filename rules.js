// The grade rules (design spec section 9), shared by the student page and the teacher site.
// The order of operations matches the Excel class record: changing it changes the last digits.

export const SCALE = [
  [0, 5], [4, 4.9], [7, 4.8], [11, 4.7], [14, 4.6], [17, 4.5], [20, 4.4], [24, 4.3], [27, 4.2], [31, 4.1],
  [34, 4], [37, 3.9], [41, 3.8], [44, 3.7], [48, 3.6], [51, 3.5], [55, 3.4], [58, 3.3], [62, 3.2], [65, 3.1],
  [70, 3], [72, 2.9], [74, 2.8], [76, 2.7], [78, 2.6], [80, 2.5], [81, 2.4], [82, 2.3], [83, 2.2], [84, 2.1],
  [85, 2], [86, 1.9], [87, 1.8], [88, 1.7], [89, 1.6], [90, 1.5], [92, 1.4], [94, 1.3], [96, 1.2], [98, 1.1],
  [100, 1],
];
export const TERMS = ['prelim', 'midterm', 'semi', 'final'];
export const CS = ['C', 'D', 'E', 'F', 'G'];
export const PT = ['L', 'M', 'N'];
export const ME = ['S'];

const HIGHEST_FIRST = SCALE.slice().reverse(); // not findLast: older phones do not have it
export const gradeOf = (pct) => HIGHEST_FIRST.find(([line]) => pct >= line)[1];

export const effective = (score, bonus = 0) => (typeof score === 'number' ? score + bonus : score === undefined && bonus ? bonus : score); // a blank counts as 0

function part(t, cols, weight) {
  let sum = 0, max = 0;
  for (const col of cols) {
    const score = effective(t.scores[col], t.bonus[col]);
    if (typeof score === 'number') sum += score; // blank and notes count 0
    max += t.columns[col]?.max ?? 0;
  }
  if (!max) return null;
  const pct = (sum / max) * 100;
  const grade = gradeOf(pct);
  return { sum, max, pct, grade, weighted: grade * weight };
}

export function computeTerm(t) {
  const [wcs, wpt, wme] = t.weights;
  const cs = part(t, CS, wcs);
  const pt = part(t, PT, wpt);
  // a note in the major exam is an error in Excel, not a 0
  const me = typeof t.scores.S === 'string' ? null : part(t, ME, wme);
  const grade = cs && pt && me ? cs.weighted + pt.weighted + me.weighted : null;
  return { parts: { cs, pt, me }, grade };
}

export function computeTerms(terms) {
  const out = {};
  let previous = null;
  for (const name of TERMS) {
    const t = terms[name];
    if (!t) {
      previous = null;
      continue;
    }
    const { parts, grade: computed } = computeTerm(t);
    const grade = t.started ? computed : null;
    let running = grade;
    if (name !== 'prelim' && grade !== null) {
      running = previous === null ? null : (grade * 2 / 3) + (previous * 1 / 3);
    }
    out[name] = { parts, grade, running, started: t.started };
    previous = running;
  }
  return out;
}

/** Attendance points of one term: present 2, late 1. attendance = {date: {sid: P|L|A}}. */
export const pointsOf = (attendance, sid) => Object.values(attendance).reduce((n, day) => n + (day[sid] === 'P' ? 2 : day[sid] === 'L' ? 1 : 0), 0);

/**
 * The bonus one student gets on a column: the smallest of the points not used on other columns, the room below the maximum, and the limit (null = none).
 * A blank counts as 0. A note, or more than 2 decimals: none. Worked out fresh each time, so applying again never adds on top.
 */
export function bonusFor(t, sid, col, limit = null) {
  const { scores, bonus } = t.grades[sid], score = scores[col] ?? 0, max = t.columns[col]?.max ?? 0;
  if (typeof score !== 'number' || Math.round(score * 100) / 100 !== score) return 0;
  const used = [...CS, ...ME].reduce((n, c) => n + (c === col ? 0 : bonus[c] ?? 0), 0);
  return Math.max(0, Math.floor(Math.min(pointsOf(t.attendance, sid) - used, max - score, limit ?? Infinity) * 100 + 1e-7) / 100);
}

export const remarks = (rating) => (rating < 3.1 ? 'Passed' : 'Failed');

// Excel's display rounding: 1.705 shows as 1.71
export const show2 = (x) => (Math.round(Number((x * 100).toPrecision(15))) / 100).toFixed(2);
