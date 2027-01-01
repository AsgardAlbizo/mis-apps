import { orders, types, formats, prefs, byId, label, fold, pathOf, empty } from './model.js';

export const schema = 'mi-estudio/v1';
export const backupSchema = 'mi-estudio/backup/v1';
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
function object(x) {
  check(x && typeof x === 'object' && !Array.isArray(x), 'Se esperaba un objeto.');
}
function fields(x, names) {
  object(x);
  for (const k of Object.keys(x)) check(names.includes(k), 'Campo desconocido: ' + k);
}
function str(s, key = 'texto', required = false) {
  check(typeof s === 'string' && (!required || s.trim()), 'Revisa el campo «' + key + '».');
  return s.trim();
}
function id(s) {
  check(
    typeof s === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,119}$/.test(s),
    'ID inválido. Usa letras, números, punto, guion o guion bajo.',
  );
  return s;
}
function number(n, min, max, key) {
  check(Number.isSafeInteger(n) && n >= min && n <= max, 'Valor inválido para ' + key + '.');
}
function list(a, key) {
  check(Array.isArray(a), '«' + key + '» debe ser una lista.');
  return a.map((v) => str(v, key, true));
}
function unique(values, msg) {
  check(new Set(values).size === values.length, msg);
}
const deckFields = ['id', 'name', 'parent', 'category', 'color'];
export function deck(x, full = false) {
  fields(x, full ? [...deckFields, ...Object.keys(prefs)] : deckFields);
  const d = { ...prefs, category: '', parent: null, color: 0, ...x };
  // Datos y respaldos anteriores a los límites compartidos.
  if (!Object.hasOwn(x, 'totalReview') && x.limitReview === 60) d.limitReview = prefs.limitReview;
  id(d.id);
  d.name = str(d.name, 'nombre', true);
  d.category = str(d.category);
  if (d.parent !== null) id(d.parent);
  number(d.color, 0, 5, 'color');
  check(['fixed', 'mixed', 'adaptive'].includes(d.mode), 'Modalidad inválida.');
  check(
    typeof d.fixed === 'string' && (d.fixed === 'default' || Object.hasOwn(formats, d.fixed)),
    'Formato fijo inválido.',
  );
  for (const k of ['matchCase', 'punctuation', 'spaces'])
    check(typeof d[k] === 'boolean', 'Ajuste inválido: ' + k);
  for (const k of ['limitNew', 'limitReview', 'totalNew', 'totalReview']) number(d[k], 0, 9999, k);
  number(d.threshold, 1, 10, 'racha');
  return d;
}
function validateTree(decks) {
  unique(
    decks.map((d) => d.id),
    'ID de mazo repetido.',
  );
  unique(
    decks.map((d) => JSON.stringify([d.parent, label(d.name)])),
    'Hay dos mazos con el mismo nombre en el mismo nivel.',
  );
  for (const d of decks) pathOf(decks, d.id);
}
const arrays = ['answers', 'distractors', 'examples', 'tags', 'modes'];
const textFields = ['back', 'explanation', 'translation', 'notes', 'source', 'level'];
export const columns = ['id', 'deck', 'type', 'front', ...arrays, ...textFields, 'manual'];
export function card(x) {
  fields(x, columns);
  const c = { ...x };
  id(c.id);
  id(c.deck);
  check(typeof c.type === 'string' && Object.hasOwn(types, c.type), 'Tipo de tarjeta inválido.');
  c.front = str(c.front, 'front', true);
  for (const k of textFields) c[k] = str(Object.hasOwn(x, k) ? x[k] : '', k);
  const defaults = {
    basic: ['front'],
    reversible: ['front', 'reverse'],
    open: ['open'],
    choice: ['choice4'],
    cloze: ['open'],
  };
  for (const k of arrays)
    c[k] = list(Object.hasOwn(x, k) ? x[k] : k === 'modes' ? defaults[c.type] : [], k);
  if (!Object.hasOwn(c, 'manual')) c.manual = false;
  check(typeof c.manual === 'boolean', 'manual debe ser true o false.');
  check(c.modes.length && c.modes.every((v) => Object.hasOwn(formats, v)), 'Modalidades inválidas.');
  unique(c.modes, 'Modalidad repetida.');
  const flash = ['basic', 'reversible'].includes(c.type);
  if (flash) {
    check(!c.manual, 'Las flashcards ya se autoevalúan. Omite manual o usa false.');
    check(c.back, 'Falta el reverso.');
    check(
      c.modes.length === defaults[c.type].length && defaults[c.type].every((v) => c.modes.includes(v)),
      'Revisa los modos de la flashcard.',
    );
  } else {
    check(
      c.modes.every((v) => ['choice4', 'choice6', 'open'].includes(v)),
      'Usa choice4, choice6 u open.',
    );
    check(c.answers.length, 'Añade al menos una respuesta válida.');
    const count = c.modes.includes('choice6') ? 5 : c.modes.includes('choice4') ? 3 : 0;
    check(c.distractors.length >= count, 'Se necesitan al menos ' + count + ' distractores.');
    if (c.type === 'choice') check(count > 0, 'Activa opciones múltiples.');
    if (c.type === 'open') check(c.modes.includes('open'), 'Activa la respuesta abierta.');
    if (c.type === 'cloze')
      check((c.front.match(/_{3,}/g) || []).length === 1, 'Marca un solo hueco con ___.');
    if (c.manual) check(c.modes.includes('open'), 'La corrección manual se aplica al modo escrito.');
  }
  unique(c.answers, 'Respuesta repetida.');
  unique(
    c.distractors.map((v) => fold(v)),
    'Hay distractores equivalentes.',
  );
  const good = new Set(c.answers.map((v) => fold(v)));
  check(
    !c.distractors.some((v) => good.has(fold(v))),
    'Un distractor coincide con una respuesta válida.',
  );
  return c;
}
function rows(data, normalize, kind) {
  check(Array.isArray(data), 'Falta una lista de ' + kind + 's.');
  return data.map((r, i) => {
    try {
      return normalize(r);
    } catch (e) {
      throw Error(kind + ' ' + (i + 1) + ': ' + e.message);
    }
  });
}
const signature = (c) => JSON.stringify([c.deck, label(c.front)]);
function validateRefs(decks, cards) {
  validateTree(decks);
  const set = new Set(decks.map((d) => d.id));
  unique(
    cards.map((c) => c.id),
    'ID de tarjeta repetido.',
  );
  unique(cards.map(signature), 'Hay anversos repetidos dentro de un mazo.');
  for (const c of cards) check(set.has(c.deck), 'No existe el mazo «' + c.deck + '» de ' + c.id + '.');
}
export function content(db) {
  return {
    schema,
    decks: db.decks.map((d) => Object.fromEntries(deckFields.map((k) => [k, d[k]]))),
    cards: db.cards,
  };
}
export function backup(db) {
  return { schema: backupSchema, exportedAt: new Date().toISOString(), data: db };
}
export function restore(raw) {
  check(raw?.schema === backupSchema, 'No es un respaldo de Mi estudio v1.');
  const data = raw.data;
  fields(data, Object.keys(empty()));
  const { theme, history, progress, order = empty().order, viewLimit = empty().viewLimit } = data;
  number(viewLimit, 0, 9999, 'límite de vistas');
  check(typeof order === 'string' && Object.hasOwn(orders, order), 'Orden de estudio inválido.');
  check(['light', 'dark', 'system'].includes(theme), 'Tema inválido.');
  const decks = rows(data.decks, (x) => deck(x, true), 'mazo'),
    cards = rows(data.cards, card, 'tarjeta');
  validateRefs(decks, cards);
  check(Array.isArray(history) && Array.isArray(progress), 'Respaldo incompleto.');
  const ids = new Set(cards.map((c) => c.id)),
    totals = new Map(),
    lastDue = new Map();
  for (const e of history) {
    fields(e, ['id', 'day', 'at', 'due', 'first', 'deck', 'mode', 'format', 'grade', 'correct']);
    id(e.deck);
    check(
      ids.has(e.id) &&
        ['adaptive', 'mixed', 'fixed'].includes(e.mode) &&
        typeof e.format === 'string' &&
        Object.hasOwn(formats, e.format) &&
        [null, true, false].includes(e.correct) &&
        typeof e.day === 'string' &&
        /^\d{4}-\d\d-\d\d$/.test(e.day) &&
        e.first === !totals.has(e.id),
      'Repaso inválido.',
    );
    number(e.at, 0, 8e15, 'fecha');
    number(e.due, e.at + 1, 8e15, 'repaso');
    number(e.grade, 0, 3, 'valoración');
    lastDue.set(e.id, e.due);
    totals.set(e.id, (totals.get(e.id) || 0) + 1);
  }
  for (const p of progress) {
    fields(p, ['id', 'interval', 'count', 'due', 'streak', 'minutes', 'unlimited']);
    if (Object.hasOwn(p, 'unlimited'))
      check(typeof p.unlimited === 'boolean', 'Excepción de vistas inválida.');
    check(
      totals.has(p.id) && lastDue.get(p.id) === p.due && totals.get(p.id) === p.count,
      'Historial y progreso incompatibles.',
    );
    number(p.interval, 0, 3650, 'intervalo');
    number(p.minutes, 0, 20, 'minutos');
    number(p.streak, 0, p.count, 'racha');
    number(p.due, 1, 8e15, 'repaso');
    totals.delete(p.id);
  }
  check(!totals.size, 'Faltan registros de progreso.');
  return { theme, decks, cards, progress, history, order, viewLimit };
}

// Una vista previa es una propuesta en memoria. Ni los datos ni el historial se escriben hasta confirmar.
export function preview(db, raw, update = false) {
  fields(raw, ['schema', 'cards', 'decks']);
  check(raw.schema === schema, 'Se esperaba schema: ' + schema + '.');
  const incoming = rows(raw.cards, card, 'tarjeta');
  const groups = rows(raw.decks === undefined ? [] : raw.decks, (x) => deck(x), 'mazo');
  check(incoming.length || groups.length, 'Archivo vacío.');
  unique(
    groups.map((d) => d.id),
    'ID de mazo repetido en el archivo.',
  );
  unique(
    incoming.map((c) => c.id),
    'ID de tarjeta repetido en el archivo.',
  );
  const next = { ...db, decks: [...db.decks], cards: [...db.cards] };
  const aliases = new Map(),
    pending = new Set(groups);
  while (pending.size) {
    const before = pending.size;
    for (const d of pending) {
      if (d.parent && pending.has(byId(groups, d.parent))) continue;
      const parent = aliases.get(d.parent) || d.parent;
      const existing = byId(next.decks, d.id);
      const similar = next.decks.find((v) => v.parent === parent && label(v.name) === label(d.name));
      const dest = existing || similar;
      if (dest) aliases.set(d.id, dest.id);
      else next.decks.push({ ...d, parent });
      pending.delete(d);
    }
    check(before > pending.size, 'Ciclo en los mazos.');
  }
  const map = new Map(db.cards.map((c, i) => [c.id, i])),
    seen = new Map(db.cards.map((c) => [signature(c), c.id]));
  const log = [],
    fileKeys = new Set();
  for (const c of incoming) {
    c.deck = aliases.get(c.deck) || c.deck;
    check(
      byId(next.decks, c.deck),
      'Falta el mazo ' + c.deck + '. Inclúyelo en decks o créalo primero.',
    );
    const key = signature(c),
      same = seen.get(key),
      idx = map.get(c.id);
    check(!fileKeys.has(key), 'Dos tarjetas del archivo tienen el mismo anverso en un mazo.');
    fileKeys.add(key);
    let status;
    if (idx !== undefined) {
      if (update) {
        check(!same || same === c.id, 'El anverso ya pertenece a otra tarjeta. Revisa ' + c.id + '.');
        next.cards[idx] = c;
        status = 'Actualizar';
      } else status = 'Omitir ID';
    } else if (same) status = 'Omitir anverso';
    else {
      next.cards.push(c);
      status = 'Nueva';
    }
    seen.set(key, c.id);
    log.push({ status, c });
  }
  validateRefs(next.decks, next.cards);
  return { next, log, added: next.decks.length - db.decks.length };
}

// CSV UTF-8. Campos de lista en JSON. Acepta comillas escapadas y saltos de línea dentro de celdas.
export function csv(cards) {
  const cell = (v) =>
    '"' + String(Array.isArray(v) ? JSON.stringify(v) : v).replaceAll('"', '""') + '"';
  return [columns.join(','), ...cards.map((c) => columns.map((k) => cell(c[k])).join(','))].join(
    '\r\n',
  );
}
export function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const data = [];
  let row = [],
    part = '',
    quoted = false,
    closed = false;
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i] ?? '\n';
    if (quoted) {
      if (ch !== '"') part += ch;
      else if (text[i + 1] === '"') {
        part += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === ',' || ch === '\n' || ch === '\r') {
      row.push(part);
      part = '';
      closed = false;
      if (ch !== ',') {
        if (row.some((s) => s.trim())) data.push(row);
        row = [];
        if (ch === '\r' && text[i + 1] === '\n') i++;
      }
    } else if (ch === '"' && !part && !closed) quoted = true;
    else {
      check(!closed && ch !== '"', 'Comillas incorrectas en CSV.');
      part += ch;
    }
  }
  check(!quoted && data.length > 1, 'CSV incompleto.');
  const keys = data.shift().map((v) => v.trim());
  check(
    keys.every((k) => columns.includes(k)),
    'Encabezado CSV inválido. Usa comas como separador.',
  );
  unique(keys, 'Columna duplicada.');
  const decks = new Map();
  const cards = data.map((r, i) => {
    check(r.length === keys.length, 'Columnas incorrectas en registro ' + (i + 1) + '.');
    const c = {};
    keys.forEach((k, j) => {
      const v = r[j];
      if (!v.trim()) return;
      if (arrays.includes(k) || k === 'manual') {
        try {
          c[k] = JSON.parse(v);
        } catch {
          throw Error('JSON inválido en ' + k + ', registro ' + (i + 1) + '.');
        }
      } else c[k] = v;
    });
    decks.set(c.deck, { id: c.deck, name: c.deck });
    return c;
  });
  return { schema, decks: [...decks.values()], cards };
}
