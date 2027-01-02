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
  limitReview: 50,
  totalNew: 20,
  totalReview: 100,
  matchCase: false,
  punctuation: false,
  spaces: false,
};
export const orders = {
  reviews: 'Primero los repasos',
  fresh: 'Primero las nuevas',
  random: 'Orden aleatorio',
};
export const empty = () => ({
  decks: [],
  cards: [],
  progress: [],
  history: [],
  theme: 'system',
  order: 'reviews',
  viewLimit: 20,
});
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
export function lineage(decks, id) {
  const path = [],
    seen = new Set();
  while (id) {
    const d = byId(decks, id);
    if (!d || seen.has(id)) throw Error('Jerarquía de mazos inválida.');
    seen.add(id);
    path.unshift(d);
    id = d.parent;
  }
  return path;
}
export function pathOf(decks, id) {
  return lineage(decks, id)
    .map((d) => d.name)
    .join(' / ');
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
  if (days === 1) d.setHours(24, 0, 0, 0);
  else if (days) d.setDate(d.getDate() + days);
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
  return next;
}
// Los intentos siguen alimentando el historial y la programación. La vista
// de la tarjeta se calcula con las fechas locales que ya guardó el historial.
export function studyDates(history, id) {
  const dates = new Map();
  for (const event of history) {
    if (id !== undefined && event.id !== id) continue;
    if (!dates.has(event.id)) dates.set(event.id, new Set());
    dates.get(event.id).add(event.day);
  }
  return dates;
}
function viewLimit(db, progress) {
  return progress?.unlimited ? 0 : (db.viewLimit ?? empty().viewLimit);
}
export function currentView(db, id, now = Date.now(), progress = byId(db.progress, id)) {
  const dates = studyDates(db.history, id).get(id);
  const today = day(now);
  return {
    limit: viewLimit(db, progress),
    number: dates ? dates.size + (dates.has(today) ? 0 : 1) : 1,
    first: !dates,
    retry: !!dates?.has(today),
  };
}
// Una valoración con intervalo corto permite terminar el reintento del
// mismo día, aunque se haya alcanzado la última vista.
export function shouldPause(limit, count, progress, today, seenToday = true) {
  return limit > 0 && count >= limit && !(progress.minutes && seenToday && day(progress.due) === today);
}
export function viewSummary(db, now = Date.now()) {
  const dates = studyDates(db.history);
  const today = day(now),
    paused = new Set();
  const count = (id) => dates.get(id)?.size || 0;
  for (const p of db.progress) {
    const cap = viewLimit(db, p);
    if (shouldPause(cap, count(p.id), p, today, dates.get(p.id)?.has(today) ?? false)) paused.add(p.id);
  }
  return { count, paused };
}
// Los datos anteriores guardaban la hora original también para «1 día».
// Ajustar solo la consulta conserva intactos el historial y los respaldos.
export function scheduledProgress(db) {
  return new Map(
    db.progress.map((p) => {
      if (p.interval !== 1) return [p.id, p];
      const due = new Date(p.due).setHours(0, 0, 0, 0);
      return [p.id, due === p.due ? p : { ...p, due }];
    }),
  );
}
// Una vista previa no reserva plazas. Solo la primera valoración del día consume
// cupo en la ubicación de la tarjeta y en el mazo que la contiene.
export function dailyPlan(db, now = Date.now()) {
  const today = day(now);
  const views = viewSummary(db, now);
  const roots = new Map(db.decks.map((d) => [d.id, lineage(db.decks, d.id)[0]]));
  const done = new Set(),
    local = new Map(),
    shared = new Map();
  const add = (map, key) => map.set(key, (map.get(key) || 0) + 1);
  for (const e of db.history) {
    if (e.day !== today || done.has(e.id)) continue;
    done.add(e.id);
    const kind = e.first ? 'new:' : 'review:';
    add(local, kind + e.deck);
    const root = roots.get(e.deck);
    if (root) add(shared, kind + root.id);
  }
  const progress = scheduledProgress(db);
  const pending = [],
    fresh = [],
    positions = new Map();
  for (const c of db.cards) {
    const s = progress.get(c.id);
    if (s) {
      if (views.paused.has(c.id)) continue;
      if (s.due <= now) pending.push({ c, s });
    } else {
      // Alternar temas en las sesiones conjuntas, manteniendo el orden de cada tema.
      const index = positions.get(c.deck) ?? local.get('new:' + c.deck) ?? 0;
      positions.set(c.deck, index + 1);
      (fresh[index] ??= []).push({ c, s });
    }
  }
  pending.sort((a, b) => a.s.due - b.s.due);
  const candidates = pending.concat(fresh.flat());
  const remaining = (id) => {
    const root = roots.get(id);
    return {
      newCards: Math.max(0, root.totalNew - (shared.get('new:' + root.id) || 0)),
      reviews: Math.max(0, root.totalReview - (shared.get('review:' + root.id) || 0)),
    };
  };
  function select(scope = '') {
    const ids = branch(db.decks, scope);
    const direct = new Map(),
      totals = new Map();
    for (const d of db.decks) {
      if (!ids.has(d.id)) continue;
      direct.set(d.id, {
        newCards: d.limitNew - (local.get('new:' + d.id) || 0),
        reviews: d.limitReview - (local.get('review:' + d.id) || 0),
      });
      const root = roots.get(d.id);
      if (!totals.has(root.id)) totals.set(root.id, remaining(root.id));
    }
    let limited = false;
    const items = candidates.filter(({ c, s }) => {
      if (!ids.has(c.deck)) return false;
      if (done.has(c.id)) return true; // reintento del mismo día
      const key = s ? 'reviews' : 'newCards';
      const here = direct.get(c.deck),
        total = totals.get(roots.get(c.deck).id);
      if (here[key] <= 0 || total[key] <= 0) {
        limited = true;
        return false;
      }
      here[key]--;
      total[key]--;
      return true;
    });
    return { items, limited };
  }
  return { select, remaining, views, progress };
}
export function queue(db, now = Date.now(), scope = '') {
  // Ordenar una sola vez al empezar, después de aplicar los cupos y vencimientos.
  const items = dailyPlan(db, now).select(scope).items;
  if (db.order === 'random') return shuffle(items);
  if (db.order === 'fresh') return items.filter((x) => !x.s).concat(items.filter((x) => x.s));
  return items;
}
