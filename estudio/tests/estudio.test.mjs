import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  empty,
  branch,
  queue,
  record,
  schedule,
  day,
  track,
  isRight,
  pickFormat,
  prefs,
} from '../model.js';
import { preview, card, backup, restore, content, parseCSV, csv } from '../transfer.js';
import { prepare, reveal, study } from '../study.js';

const sample = JSON.parse(readFileSync(new URL('../ejemplos.json', import.meta.url), 'utf8'));
const init = () => preview(empty(), sample).next;
const now = new Date(2026, 4, 5, 8, 30).getTime();
const single = (c, ds = []) => ({ schema: sample.schema, decks: ds, cards: [c] });
test('La muestra contiene los cinco tipos y se importa sin progreso', () => {
  const db = init();
  assert.deepEqual(
    new Set(db.cards.map((c) => c.type)),
    new Set(['basic', 'choice', 'open', 'cloze', 'reversible']),
  );
  assert.equal(db.progress.length, 0);
  assert.deepEqual(preview(empty(), content(db)).next, db);
  assert.equal(queue(db, now).length, 12);
});
test('Dos valoraciones positivas por etapa, límites de dificultad y reintento', () => {
  const db = init(),
    c = db.cards[0];
  for (const n of [4, 4, 6, 6, 0]) {
    const item = prepare(db, c.id);
    assert.equal(item.options.length, n);
    if (n) {
      assert.equal(new Set(item.options).size, n);
      assert.ok(item.options.includes('with'));
      assert.ok(item.options.every((x) => x === 'with' || c.distractors.includes(x)));
    } else assert.equal(item.format, 'open');
    reveal(item, 'with');
    record(db, c, item.format, 2, item.correct, db.progress[0]?.due || now);
  }
  record(db, c, 'open', 3, false, db.progress[0].due);
  const e = db.history.at(-1);
  assert.equal(e.grade, 3);
  assert.equal(e.correct, false);
  assert.equal(e.due - e.at, 300000);
  assert.equal(prepare(db, c.id).format, 'choice4');
  assert.equal(track('choice4'), 'recognition');
  assert.equal(track('open'), 'recall');
});
test('Modo fijo, mixto, umbral del mazo y tarjetas reversibles', () => {
  const db = init(),
    c = db.cards[0],
    rev = db.cards.find((c) => c.type === 'reversible');
  assert.equal(pickFormat(c, { ...prefs, mode: 'fixed', fixed: 'open' }), 'open');
  assert.equal(pickFormat(c, { ...prefs, mode: 'fixed', fixed: 'reverse' }), 'choice4');
  assert.equal(pickFormat(c, { ...prefs, mode: 'mixed' }, { count: 4 }), 'choice6');
  assert.equal(pickFormat(c, { ...prefs, threshold: 1 }, { streak: 2 }), 'open');
  assert.equal(pickFormat(rev, prefs, { count: 1 }), 'reverse');
  assert.equal(pickFormat(rev, prefs, { count: 2 }), 'front');
  assert.equal(pickFormat(db.cards.at(-1), prefs, { streak: 100 }), 'front');
});
test('Autoevaluación sin inventar aciertos, respuesta omitida y múltiples soluciones', () => {
  const db = init();
  for (const c of db.cards.filter((c) => c.manual || c.back)) {
    const s = prepare(db, c.id);
    reveal(s, 'test');
    assert.equal(s.correct, null);
  }
  const c = db.cards.find((c) => c.id === 'c1-force'),
    s = prepare(db, c.id);
  reveal(s);
  assert.equal(s.correct, false);
  assert.ok(isRight(c, ' ENTER  into force! ', prefs));
  assert.ok(isRight(c, 'come into effect', prefs));
  for (const [key, ans] of [
    ['matchCase', 'Come into force'],
    ['punctuation', 'come into force.'],
    ['spaces', 'come  into force'],
  ])
    assert.equal(isRight(c, ans, { ...prefs, [key]: true }), false);
});
test('Intervalos iniciales, crecimiento, tope y fecha local', () => {
  assert.deepEqual(
    [0, 1, 2, 3].map((g) => {
      const s = schedule(null, g, null, now);
      return [s.minutes, s.interval];
    }),
    [
      [5, 0],
      [20, 0],
      [0, 1],
      [0, 4],
    ],
  );
  assert.deepEqual(
    [0, 1, 2, 3].map((g) => schedule({ interval: 10 }, g, true, now).interval),
    [0, 13, 24, 34],
  );
  assert.equal(schedule({ interval: 3300 }, 3, true, now).interval, 3650);
  assert.equal(day(schedule(null, 2, true, now).due), '2026-05-06');
});
test('Los cupos diarios se aplican por mazo. Reintentar no consume otra plaza', () => {
  const db = init();
  db.decks.forEach((d) => {
    d.limitNew = 1;
    d.limitReview = 0;
  });
  const c = db.cards[0];
  assert.equal(queue(db, now).length, 3);
  record(db, c, 'choice4', 2, false, now);
  assert.equal(queue(db, now + 299999).length, 2);
  assert.equal(queue(db, now + 300000)[0].c.id, c.id);
  record(db, c, 'choice4', 2, true, now + 300000);
  const due = db.progress[0].due;
  assert.equal(queue(db, due).length, 3);
  db.decks[0].limitReview = 1;
  assert.equal(queue(db, due).length, 4);
  assert.equal(queue(db, due)[0].c.id, c.id);
});
test('Importación con submazos en desorden, alias, duplicados y actualización por ID', () => {
  const db = init(),
    c = db.cards[0];
  record(db, c, 'choice4', 1, true, now);
  const incoming = single({ ...c, notes: 'corrección' });
  assert.equal(preview(db, incoming).log[0].status, 'Omitir ID');
  const { next } = preview(db, incoming, true);
  assert.notEqual(db.cards[0].notes, next.cards[0].notes);
  assert.deepEqual(next.progress, db.progress);
  assert.deepEqual(next.history, db.history);
  const alias = single({ ...c, id: 'new', deck: 'alias' }, [{ id: 'alias', name: 'PREPOSICIONES' }]);
  assert.equal(preview(db, alias).log[0].status, 'Omitir anverso');
  const sub = single({ ...c, id: 'new', deck: 'child' }, [
    { id: 'child', name: 'Sub', parent: 'top' },
    { id: 'top', name: 'Idiomas' },
  ]);
  assert.equal(branch(preview(db, sub).next.decks, 'top').size, 2);
  sub.decks[1].parent = 'child';
  assert.throws(() => preview(db, sub), /Ciclo/);
});
test('El validador rechaza tipos, referencias, huecos y opciones inválidas', () => {
  const c = sample.cards[0];
  for (const change of [
    { front: '___ y ___' },
    { front: 'sin hueco' },
    { type: ['open'] },
    { type: 'inventada' },
    { answers: [] },
    { modes: ['reverse'] },
    { manual: 'false' },
    { unknown: true },
    { distractors: ['a', 'b', 'c'] },
    { distractors: ['with.', 'to', 'in', 'on', 'of'] },
    { distractors: ['to', 'To', 'a', 'b', 'c'] },
  ]) {
    assert.throws(() => card({ ...c, ...change }));
  }
  assert.throws(() => preview(empty(), single(c)), /Falta el mazo/);
  assert.throws(() => preview(empty(), { ...sample, cards: [c, c] }), /ID/);
});
test('CSV con comas, comillas, saltos de línea, Unicode y BOM', () => {
  const db = init();
  db.cards[0].notes = '中文, "fácil"\ncon otra línea';
  const raw = parseCSV('\ufeff' + csv(db.cards));
  assert.deepEqual(preview(empty(), raw).next.cards, db.cards);
  assert.throws(() => parseCSV('id,front\nx,"sin cierre'));
  assert.throws(() => parseCSV('id,id\nx,x'));
});
test('La copia completa conserva preferencias y repasos y rechaza fechas dañadas', () => {
  const db = init();
  db.theme = 'dark';
  db.decks[0].limitNew = 100;
  record(db, db.cards[0], 'choice4', 3, true, now);
  const copy = JSON.parse(JSON.stringify(backup(db)));
  assert.deepEqual(restore(copy), db);
  assert.equal(content(db).progress, undefined);
  assert.throws(() => restore(content(db)));
  copy.data.progress[0].due++;
  assert.throws(() => restore(copy));
});
test('El contenido importado se presenta como texto plano y la solución se oculta hasta responder', () => {
  const db = init(),
    c = db.cards.at(-1);
  c.front = '<b>Pregunta</b>';
  c.back = '<img src=x>';
  const s = { pos: 0, ids: [c.id], item: prepare(db, c.id) };
  assert.ok(study(s).includes('&lt;b&gt;'));
  assert.ok(!study(s).includes('img src'));
  reveal(s.item);
  assert.ok(study(s).includes('&lt;img src=x&gt;'));
});
