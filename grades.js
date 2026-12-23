// The student page "My grades". Everything from the server is shown as text, never as HTML.
import { SCALE, TERMS, CS, PT, ME, computeTerms, effective, gradeOf, remarks, show2 } from './rules.js';

const NAMES = { prelim: 'Prelim', midterm: 'Midterm', semi: 'Semi-final', final: 'Final' };
const PARTS = [['cs', 'Quizzes and class standing', CS], ['pt', 'Performance tasks', PT], ['me', 'Major exam', ME]];
const COLS = [...CS, ...PT, ...ME];
const MARKS = { P: 'Present', L: 'Late', A: 'Absent' };
const KEY = 'grades-s', ASKED = 'grades-c'; // the session; and what a code was sent for, because a phone can drop this page while the student reads the email
const CODE_MS = 10 * 60 * 1000;
const LIMIT = 60000;

const el = (tag, cls = '', ...content) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.append(...content); // strings become text, never HTML
  return n;
};

// ---------- requests ----------
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** One server call. A busy server or a lost connection is tried again for up to 60 seconds; any other error is thrown at once, with its code. */
export async function call(name, token, body, { fetch = window.fetch.bind(window), wait = sleep } = {}) {
  if (!window.API_URL) throw new Error('This page did not load completely. Reload it. If you see this again, tell your teacher.');
  const began = Date.now(), abort = new AbortController(), timer = setTimeout(() => abort.abort(), LIMIT);
  let waited = 0;
  try {
    for (;;) {
      let reply = null;
      try {
        // text/plain keeps this a "simple" cross-origin request: no preflight, which Apps Script cannot answer
        const res = await fetch(window.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ name, token, body }), signal: abort.signal });
        reply = await res.json();
      } catch (_) { /* no connection, or a page from Google instead of a reply: try again */ }
      if (reply && reply.ok) return reply.data;
      if (reply && reply.code !== 500) throw Object.assign(new Error(reply.error || 'Something went wrong.'), { code: reply.code });
      const ms = 2000 + Math.random() * 4000;
      if (Math.max(waited, Date.now() - began) + ms > LIMIT) throw new Error('The site is busy. Please try again in a few minutes.');
      await wait(ms);
      waited += ms;
    }
  } finally {
    clearTimeout(timer);
  }
}

// ---------- the grades ----------
const num = (x) => String(Number(show2(x))); // 18, 17.5
const rows = (list) => {
  const dl = el('dl');
  for (const [label, value, cls] of list) dl.append(el('div', cls, el('dt', '', label), el('dd', '', value)));
  return dl;
};

function scoreText(t, col) {
  const score = t.scores[col], bonus = t.bonus[col], max = num(t.columns[col].max);
  if (score === undefined) return `no score yet (counts as 0 for now)${bonus ? ` + ${num(bonus)} attendance = ${num(bonus)}/${max}` : `, out of ${max}`}`;
  if (typeof score === 'string') return col === 'S' ? score : `${score} (counts as 0 for now)`;
  return bonus ? `${num(score)}/${max} + ${num(bonus)} attendance = ${num(effective(score, bonus))}/${max}` : `${num(score)}/${max}`;
}

function partView([key, title, cols], i, t, result) {
  const p = result.parts[key], used = cols.filter((c) => t.columns[c]);
  const list = used.map((c) => [t.columns[c].title, scoreText(t, c)]);
  if (p) {
    list.push(['Total', `${num(p.sum)}/${num(p.max)} = ${show2(p.pct)}%`, 'sum']);
    list.push(['Grade × weight', `${show2(p.grade)} × ${show2(t.weights[i])} = ${show2(p.weighted)}`]);
  }
  const box = el('section', '', el('h4', '', `${title} (${num(t.weights[i] * 100)}%)`), used.length ? rows(list) : el('p', 'note', 'Nothing here yet.'));
  const shown = p && Number(show2(p.pct)); // 29/50 is 57.99999999999999 in Excel too, but shows as 58.00
  if (p && gradeOf(shown) !== p.grade) box.append(el('p', 'note', `Read as just ${shown > p.pct ? 'under' : 'over'} ${show2(p.pct)}%, the same as in the class record.`));
  return box;
}

function gradeRows(name, results) {
  const { grade, running } = results[name], before = TERMS[TERMS.indexOf(name) - 1];
  const list = [[`${NAMES[name]} grade`, grade === null ? 'Term grade not complete yet' : show2(grade), 'big']];
  if (!before) return list;
  const label = name === 'final' ? 'Final rating' : 'Running grade';
  const earlier = before === 'prelim' ? 'the Prelim grade' : `the running grade at ${NAMES[before]}`;
  if (running === null) {
    list.push([label, `Cannot be computed yet: it needs ${grade === null ? `the ${NAMES[name]} grade` : earlier}.`]);
    return list;
  }
  const previous = show2(results[before].running);
  list.push([`With ${before === 'prelim' ? 'prelim' : earlier} (${previous})`, `${show2(grade)} × 2/3 + ${previous} × 1/3 = ${show2(running)}`], [label, show2(running), 'big']);
  if (name === 'final') list.push(['Remarks', remarks(running), 'big']);
  return list;
}

function attendanceView(t) {
  const used = COLS.filter((c) => t.bonus[c]).map((c) => `${num(t.bonus[c])} on ${t.columns[c].title}`);
  if (!used.length && !t.attendance.length) return '';
  const box = el('section', '', el('h4', '', 'Attendance'));
  const count = (mark) => t.attendance.filter((a) => a.mark === mark).length;
  const [p, l, a] = ['P', 'L', 'A'].map(count);
  if (t.attendance.length) box.append(el('p', '', `${p} present, ${l} late, ${a} absent = ${p * 2 + l} points`));
  if (used.length) box.append(el('p', '', `used: ${used.join(', ')}`));
  if (t.attendance.length) box.append(rows(t.attendance.map(({ date, mark }) => [date, MARKS[mark]])));
  return box;
}

/** The answer first: the grades of the term, and where the one that counts stands between 1.00 and 5.00. */
function summaryView(name, t, { grade, running }) {
  const figure = (label, value, counts) => el('p', counts ? 'figure counts' : 'figure', el('span', '', label), ' ', el('strong', '', value === null ? 'Not yet' : show2(value)));
  const box = el('div', 'summary', figure(`${NAMES[name]} grade`, grade, name === 'prelim')), final = name === 'final', value = running === null ? grade : running;
  if (name !== 'prelim') box.append(figure(final ? 'Final rating' : 'Running grade', running, true));
  if (final && running !== null) box.append(el('p', `verdict ${remarks(running).toLowerCase()}`, remarks(running)));
  if (value !== null) {
    const mark = el('i'), scale = el('div', 'scale', mark, el('span', '', '1.00 highest'), el('span', '', '3.10 fails'), el('span', '', '5.00'));
    mark.style.left = `${(value - 1) / 4 * 100}%`;
    scale.setAttribute('aria-hidden', 'true'); // the same in numbers is beside it
    box.append(scale);
  }
  if (final && running !== null && running < 3.1 && show2(running) === '3.10') box.append(el('p', 'note', 'Your exact final rating is just under 3.10.')); // it shows 3.10 and still passes
  if (grade !== null && COLS.some((c) => t.columns[c] && typeof t.scores[c] !== 'number')) box.append(el('p', 'note', 'Some scores are missing and count as 0 for now, so this grade can still change.'));
  return box;
}

function termView(name, t, results) {
  if (!t.started) return el('div', 'term', el('p', '', 'Not started'), attendanceView(t));
  return el('div', 'term', summaryView(name, t, results[name]), ...PARTS.map((part, i) => partView(part, i, t, results[name])), rows(gradeRows(name, results)), attendanceView(t));
}

/** Tabs over the panels: arrow keys, Home and End move between them. */
function tabList(label, id, names, panels, first) {
  const list = el('div', 'tabs');
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', label);
  const tabs = names.map((name, i) => {
    const tab = el('button', '', NAMES[name]);
    tab.type = 'button';
    tab.id = `${id}-tab-${name}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panels[i].id = `${id}-${name}`);
    panels[i].setAttribute('role', 'tabpanel');
    panels[i].setAttribute('aria-labelledby', tab.id);
    panels[i].tabIndex = 0;
    tab.addEventListener('click', () => select(i));
    return tab;
  });
  const select = (at) => tabs.forEach((tab, i) => {
    tab.setAttribute('aria-selected', String(i === at));
    tab.tabIndex = i === at ? 0 : -1;
    panels[i].hidden = i !== at;
  });
  list.addEventListener('keydown', (e) => {
    const at = tabs.indexOf(e.target), last = tabs.length - 1;
    const to = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    select(to);
    tabs[to].focus();
  });
  list.append(...tabs);
  select(first);
  return list;
}

function classView(c, i) {
  const names = TERMS.filter((name) => c.terms[name]), results = computeTerms(c.terms), heading = `${c.subject} · ${c.section}`;
  const panels = names.map((name) => termView(name, c.terms[name], results));
  const started = names.filter((name) => c.terms[name].started);
  const first = Math.max(0, names.indexOf(started[started.length - 1]));
  return el('section', 'panel', el('h2', '', heading), el('p', 'note', c.title),
    names.length > 1 ? tabList(`Terms of ${heading}`, `class-${i}`, names, panels, first) : el('h3', '', NAMES[names[0]]), ...panels);
}

function howToRead() {
  return el('details', 'panel', el('summary', '', 'How to read this'),
    el('p', '', 'In each part, your points are divided by the highest possible points. The scale below turns that percentage into a grade, and the grade is multiplied by the weight of the part. The three results are added to get the term grade.'),
    rows(SCALE.map(([line, grade]) => [`${line}% and up`, show2(grade)]).reverse()));
}

/** Shows the reply of m_grades in root. */
export function renderGrades(root, data) {
  if (!data.classes.length) {
    root.replaceChildren(el('p', 'panel', 'Your teacher has not posted grades yet.'));
    return;
  }
  root.replaceChildren(...data.classes.map(classView),
    el('p', 'note', '1.00 is the highest grade. A final rating below 3.10 is passing.'),
    el('p', 'note', 'Numbers shown are rounded. Your grade is computed from the exact values.'),
    howToRead());
}

// ---------- signing in ----------
const live = (role, cls) => {
  const p = el('p', cls);
  p.setAttribute('role', role);
  return p;
};
const SID = { name: 'sid', label: 'Student ID', autocomplete: 'username' };
/** Storage can be blocked by the browser: the page then works until it is closed. */
const store = (where, key, value) => {
  try {
    if (value === undefined) return window[where].getItem(key) || '';
    if (value) window[where].setItem(key, value); else window[where].removeItem(key);
  } catch (_) { /* blocked */ }
  return '';
};

function formView(title, note, fields, button) {
  const form = el('form', title ? 'panel' : '', title ? el('h2', '', title) : '', el('p', 'note', note)), error = live('alert', 'err'), status = live('status', 'note');
  for (const { name, label, autocomplete, type = 'text', mode } of fields) {
    const input = el('input');
    Object.assign(input, { name, type, autocomplete, required: true, spellcheck: false });
    input.setAttribute('autocapitalize', 'none');
    if (mode) input.setAttribute('inputmode', mode);
    form.append(el('label', 'fld', el('span', '', label), input));
  }
  form.append(el('button', '', button), status, error);
  return { form, error, status };
}

export function start(root, deps) {
  let token = store('localStorage', KEY), asked = null, busy = false;
  const keep = (value) => { token = value; store('localStorage', KEY, value); };

  const ask = formView('Sign in', 'A code is sent to your Gmail. Your Gmail is used only for signing in to see your grades. Your teacher can see it.',
    [{ name: 'name', label: 'Full name', autocomplete: 'name' }, SID, { name: 'gmail', label: 'Your own Gmail address', type: 'email', autocomplete: 'email' }], 'Send code');
  const enter = formView('Enter your code', '', [{ name: 'code', label: '6-digit code', autocomplete: 'one-time-code', mode: 'numeric' }], 'Sign in');
  const slip = formView('', 'A printed code from your teacher opens your grades without Gmail. It works once.', [SID, { name: 'code', label: 'Code', autocomplete: 'off' }], 'Use code');
  const back = el('button', 'ghost', 'Change details or send a new code');
  back.type = 'button';
  enter.form.append(back);
  const first = el('div', '', ask.form, el('details', 'panel first', el('summary', '', 'Have a printed code?'), slip.form));
  const out = el('div', '', first, enter.form, el('p', 'note', 'You stay signed in on this phone or computer. If other people use it too, sign out when you are done.'));
  const status = live('status', ''), error = live('alert', 'err'), grades = el('div');
  const again = el('button', '', 'Try again'), leave = el('button', 'ghost', 'Sign out');
  const inside = el('div', '', el('div', 'top', status, leave), error, grades, again);
  again.type = leave.type = 'button';

  /** Shows the first form, or the one for the code when details were sent: {sid, gmail, until}. */
  function step(sentFor) {
    asked = sentFor;
    store('sessionStorage', ASKED, asked ? JSON.stringify(asked) : '');
    first.hidden = !!asked;
    enter.form.hidden = !asked;
    enter.form.reset();
    ask.error.textContent = slip.error.textContent = enter.error.textContent = '';
    if (asked) enter.form.querySelector('.note').textContent = `If your name and ID are in a class list, a code is on its way to ${asked.gmail}. It works for 10 minutes. No email after a few minutes? Look in Spam, then check your details.`;
  }

  function signOut(reason) {
    keep('');
    step(null);
    grades.replaceChildren();
    status.textContent = error.textContent = '';
    inside.hidden = true;
    out.hidden = false;
    ask.error.textContent = reason;
    ask.form.elements.name.focus();
  }

  const waitingView = (gmail) => el('section', 'panel', el('h2', '', 'Waiting for your teacher to approve your Gmail.'),
    el('p', '', `Your address ${gmail} is confirmed. When your teacher approves it, your grades show here. Open this page again on this phone or computer: you do not need another code.`),
    el('p', 'note', 'If it takes long, ask your teacher.'));

  async function load() {
    const mine = token;
    out.hidden = true;
    inside.hidden = false;
    again.hidden = true;
    error.textContent = '';
    status.textContent = 'Loading your grades…';
    try {
      const data = await call('m_grades', mine, {}, deps);
      if (token !== mine) return; // signed out while waiting
      if (data.waiting && !data.classes.length) {
        grades.replaceChildren(waitingView(data.gmail));
        again.textContent = 'Check again';
        again.hidden = false;
      } else {
        renderGrades(grades, data);
        if (data.waiting) grades.append(el('p', 'note', 'Another teacher has not approved your Gmail yet. Their classes are not shown.'));
      }
      status.textContent = data.name ? `Grades of ${data.name}` : 'You are signed in.';
      const top = grades.querySelector('h2, p');
      top.tabIndex = -1;
      top.focus(); // the form that had the focus is gone
    } catch (x) {
      if (token !== mine) return;
      if (x.code === 401) { signOut(x.message); return; }
      status.textContent = '';
      error.textContent = x.message;
      again.textContent = 'Try again';
      again.hidden = false;
      again.focus();
    }
  }

  function onSubmit(view, says, send) {
    const button = view.form.querySelector('button');
    view.form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy) return;
      view.error.textContent = '';
      busy = back.disabled = true;
      button.setAttribute('aria-disabled', 'true'); // not disabled: that would drop the keyboard focus
      view.status.textContent = `${says} This can take a minute when many students are online.`;
      try {
        await send(view.form.elements);
      } catch (x) {
        view.error.textContent = x.message;
      } finally {
        busy = back.disabled = false;
        button.removeAttribute('aria-disabled');
        view.status.textContent = '';
      }
    });
  }
  const signedIn = (reply) => {
    keep(reply.token);
    ask.form.reset();
    slip.form.reset();
    step(null);
    load();
  };
  const once = () => String(Math.random()).slice(2); // the same for every try of one press, so that a lost reply does not use up the code
  onSubmit(ask, 'Sending your code…', async (f) => {
    const sid = f.sid.value.trim(), gmail = f.gmail.value.trim();
    await call('m_code', '', { sid, name: f.name.value, gmail }, deps);
    step({ sid, gmail, until: Date.now() + CODE_MS });
    enter.form.elements.code.focus();
  });
  onSubmit(enter, 'Signing in…', async (f) => signedIn(await call('m_confirm', '', { sid: asked.sid, gmail: asked.gmail, code: f.code.value.replace(/\D/g, ''), once: once() }, deps)));
  onSubmit(slip, 'Signing in…', async (f) => signedIn(await call('m_activate', '', { sid: f.sid.value, code: f.code.value.replace(/[\s-]/g, ''), once: once() }, deps)));

  back.addEventListener('click', () => { step(null); ask.form.elements.name.focus(); });
  again.addEventListener('click', load);
  leave.addEventListener('click', () => signOut(''));
  root.replaceChildren(out, inside);
  inside.hidden = true;
  let before = null;
  try { before = JSON.parse(store('sessionStorage', ASKED) || 'null'); } catch (_) { /* not ours */ }
  step(before && before.until > Date.now() ? before : null);
  if (token) load();
}

const app = document.getElementById('grades-app');
if (app) start(app);
