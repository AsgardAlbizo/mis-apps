// Funciones puras. Se usan fechas locales para los límites y días de calendario para los intervalos.
export const types = {
  basic: 'Flashcard',
  reversible: 'Reversible',
  choice: 'Opción múltiple',
  open: 'Respuesta abierta',
  cloze: 'Completar hueco',
};
export const formats = {
  front: 'Anverso',
  reverse: 'Reverso',
  choice4: '4 opciones',
  choice6: '6 opciones',
  open: 'Escribir',
};
export const grades = ['Otra vez', 'Difícil', 'Bien', 'Fácil'];
export const prefs = {
  mode: 'adaptive',
  fixed: 'default',
  threshold: 2,
  limitNew: 10,
  limitReview: 60,
  matchCase: false,
  punctuation: false,
  spaces: false,
};
export const empty = () => ({ decks: [], cards: [], progress: [], history: [], theme: 'system' });
export const uid = () => crypto.randomUUID();
export const unique = (items) => Array.from(new Set(items));
export const byId = (items, id) => items.find((item) => item.id === id);
export const label = (s) => s.trim().replace(/\s+/g, ' ').normalize('NFC').toLowerCase();
export function fold(s, settings = prefs) {
  let v = s.normalize('NFC');
  if (!settings.matchCase) v = v.toLowerCase();
  if (!settings.punctuation) v = v.replace(/\p{P}/gu, '');
  if (!settings.spaces) v = v.replace(/\s+/gu, '');
  return v;
}
export const isRight = (c, s, p) => c.answers.some((answer) => fold(answer, p) === fold(s, p));
export function pathOf(decks, id) {
  const path = [],
    seen = new Set();
  while (id) {
    const d = byId(decks, id);
    if (!d || seen.has(id)) throw Error('Jerarquía de mazos inválida.');
    seen.add(id);
    path.unshift(d.name);
    id = d.parent;
  }
  return path.join(' / ');
}
export function branch(decks, id) {
  if (!id) return new Set(decks.map((d) => d.id));
  const ids = new Set([id]);
  for (const parent of ids) for (const d of decks) if (d.parent === parent) ids.add(d.id);
  return ids;
}
export function day(ms) {
  const t = new Date(ms);
  return [t.getFullYear(), t.getMonth() + 1, t.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-');
}
export function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[j], a[i]] = [a[i], a[j]];
  }
  return a;
}
export function choices(card, format) {
  const n = format === 'choice6' ? 6 : 4;
  return shuffle([card.answers[0], ...shuffle(card.distractors).slice(0, n - 1)]);
}
export const recognition = (f) => f === 'choice4' || f === 'choice6';
export const track = (f) => (recognition(f) ? 'recognition' : 'recall');
export function pickFormat(c, p, s = {}) {
  const modes = c.modes;
  if (p.mode === 'fixed') return modes.includes(p.fixed) ? p.fixed : modes[0];
  if (p.mode === 'mixed' || c.type === 'reversible') return modes[(s.count || 0) % modes.length];
  const steps = ['choice4', 'choice6', 'open'].filter((f) => modes.includes(f));
  return steps[Math.min(steps.length - 1, Math.floor((s.streak || 0) / p.threshold))] || modes[0];
}
// Los fallos objetivos siempre vuelven pronto, incluso con autoevaluación «Fácil».
export function schedule(s, grade, correct, at) {
  const retry = grade === 0 || correct === false;
  let days = 0,
    minutes = 0;
  if (retry) minutes = 5;
  else if (!s?.interval) {
    if (grade === 1) minutes = 20;
    else days = grade === 2 ? 1 : 4;
  } else
    days = Math.min(3650, Math.max(s.interval + 1, Math.round(s.interval * [0, 1.3, 2.4, 3.4][grade])));
  const d = new Date(at);
  if (days) d.setDate(d.getDate() + days);
  else d.setTime(at + minutes * 60000);
  return {
    due: d.getTime(),
    interval: days,
    minutes,
    streak: retry ? 0 : grade === 1 ? Math.max(0, (s?.streak || 0) - 1) : (s?.streak || 0) + 1,
    count: (s?.count || 0) + 1,
  };
}
export function record(db, c, format, grade, correct, at = Date.now()) {
  const prev = byId(db.progress, c.id);
  const next = schedule(prev, grade, correct, at);
  if (prev) Object.assign(prev, next);
  else db.progress.push({ id: c.id, ...next });
  db.history.push({
    id: c.id,
    deck: c.deck,
    mode: byId(db.decks, c.deck).mode,
    at,
    day: day(at),
    format,
    grade,
    correct,
    due: next.due,
    first: !prev,
  });
}
export function queue(db, now = Date.now()) {
  const today = day(now),
    done = new Set(),
    usage = new Map();
  for (const e of db.history) {
    if (e.day !== today || done.has(e.id)) continue;
    done.add(e.id);
    const key = [e.deck, e.first].join(':');
    usage.set(key, (usage.get(key) || 0) + 1);
  }
  const deck = new Map(db.decks.map((d) => [d.id, d])),
    progress = new Map(db.progress.map((p) => [p.id, p]));
  const list = db.cards
    .map((c) => ({ c, s: progress.get(c.id) }))
    .filter(({ s }) => !s || s.due <= now);
  list.sort((a, b) => (a.s?.due ?? Infinity) - (b.s?.due ?? Infinity));
  return list.filter(({ c, s }) => {
    if (done.has(c.id)) return true; // reaprendizaje, sin consumir otra plaza
    const d = deck.get(c.deck),
      key = [d.id, !s].join(':'),
      used = usage.get(key) || 0;
    usage.set(key, used + 1);
    return used < (s ? d.limitReview : d.limitNew);
  });
}
