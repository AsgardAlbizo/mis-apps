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

function course(size = 30) {
  const decks = [
    { id: 'c1', name: 'English — C1 Advanced' },
    { id: 'prep', parent: 'c1', name: 'Preposiciones dependientes' },
    { id: 'v', parent: 'prep', name: 'Verbo + preposición' },
    { id: 'adj', parent: 'prep', name: 'Adjetivo + preposición' },
    { id: 'n', parent: 'prep', name: 'Sustantivo + preposición' },
    { id: 'coll', parent: 'c1', name: 'Colocaciones' },
    { id: 'adv', parent: 'coll', name: 'Adverbio + adjetivo' },
    { id: 'other', name: 'Otro mazo' },
  ];
  const cards = ['v', 'adj', 'n', 'adv', 'other'].flatMap((deck) =>
    Array.from({ length: size }, (_, i) => ({
      id: deck + i,
      deck,
      front: deck + i,
      back: 'respuesta',
      type: 'basic',
    })),
  );
  return preview(empty(), { schema: sample.schema, decks, cards }).next;
}
test('Cualquier tema puede consumir el cupo del mazo, incluso desde otra sección', () => {
  const db = course();
  const count = (id) => queue(db, now, id).length;
  assert.equal(count(''), 30);
  assert.equal(count('c1'), 20);
  assert.equal(count('prep'), 20);
  assert.equal(count('adv'), 10);
  assert.equal(new Set(queue(db, now, 'c1').map((x) => x.c.deck)).size, 4);
  const learn = (id, n) =>
    queue(db, now, id)
      .slice(0, n)
      .forEach(({ c }) => record(db, c, 'front', 2, null, now));
  learn('adv', 10);
  assert.equal(count('coll'), 0);
  assert.equal(count('prep'), 10);
  learn('n', 7);
  assert.equal(count('v'), 3);
  assert.equal(count('adj'), 3);
  assert.equal(count('c1'), 3);
  learn('adj', 3);
  assert.equal(count('v'), 0);
  assert.equal(count('c1'), 0);
  assert.equal(count(''), 10);
  const midnight = new Date(2026, 4, 6).getTime();
  const nextDay = queue(db, midnight, 'c1');
  assert.equal(nextDay.filter((x) => !x.s).length, 20);
  assert.equal(nextDay.filter((x) => x.s).length, 20);
});
test('Hasta 50 repasos por tema y 100 por mazo, independientes de nuevas y reintentos', () => {
  const db = course(75);
  for (const c of db.cards)
    if (!c.id.endsWith('0') && c.deck !== 'other') record(db, c, 'front', 2, null, now - 86400000);
  const reviews = (id) => queue(db, now, id).filter((x) => x.s);
  assert.equal(reviews('c1').length, 100);
  assert.equal(reviews('v').length, 50);
  for (const id of ['adv', 'n'])
    for (const { c } of reviews(id)) record(db, c, 'front', c.id === 'adv1' ? 0 : 2, null, now);
  assert.equal(reviews('adj').length, 0);
  assert.equal(queue(db, now, 'c1').length, 20);
  assert.deepEqual(
    queue(db, now + 300000, 'c1')
      .filter((x) => x.s)
      .map((x) => x.c.id),
    ['adv1'],
  );
  for (const { c } of queue(db, now, 'c1')) record(db, c, 'front', 2, null, now);
  assert.equal(queue(db, now, 'c1').length, 0);
  assert.equal(queue(db, now + 300000, 'c1').length, 1);
});
test('Los límites locales de una sección solo afectan a sus tarjetas directas', () => {
  const db = course();
  db.decks[0].totalNew = 6;
  db.decks[1].limitNew = 0;
  db.cards[0].deck = 'prep';
  assert.equal(queue(db, now, 'prep').length, 6);
  assert.ok(queue(db, now, 'prep').every((x) => x.c.deck !== 'prep'));
  db.decks[0].totalNew = 0;
  assert.equal(queue(db, now, 'adj').length, 0);
  assert.equal(queue(db, now).length, 10);
});
test('Los respaldos antiguos conservan el progreso y los límites personalizados', () => {
  const db = course();
  record(db, db.cards[0], 'front', 2, null, now);
  for (const d of db.decks) {
    delete d.totalNew;
    delete d.totalReview;
    d.limitReview = d.id === 'v' ? 37 : 60;
  }
  const upgraded = restore(backup(db));
  assert.equal(upgraded.decks[2].limitReview, 37);
  assert.equal(upgraded.decks[3].limitReview, 50);
  assert.equal(upgraded.decks[0].totalReview, 100);
  assert.equal(queue(upgraded, now, 'c1').length, 19);
  Object.assign(upgraded.decks[0], { totalNew: 4, totalReview: 25, limitReview: 60 });
  const copy = restore(backup(upgraded));
  assert.deepEqual(copy, upgraded);
  assert.equal(queue(copy, now, 'c1').length, 3);
  assert.equal(content(copy).decks[0].totalNew, undefined);
  copy.decks[0].totalReview = -1;
  assert.throws(() => restore(backup(copy)), /totalReview/);
});

test('El orden de la sesión respeta los cupos, los temas y la prioridad de los repasos vencidos', () => {
  const db = course();
  const [first, second, later] = db.cards;
  record(db, second, 'front', 2, null, now - 86400000);
  record(db, first, 'front', 2, null, now - 86400000 - 10000);
  record(db, later, 'front', 2, null, now);
  const ids = () => queue(db, now, 'v').map((x) => x.c.id);
  const reviews = ids();
  assert.equal(reviews.length, 11);
  assert.deepEqual(reviews.slice(0, 2), [first.id, second.id]);
  assert.ok(!reviews.includes(later.id));
  db.order = 'fresh';
  assert.deepEqual(ids(), [...reviews.slice(2), ...reviews.slice(0, 2)]);
  db.order = 'random';
  assert.deepEqual(ids().sort(), reviews.slice().sort());
  assert.equal(restore(backup(db)).order, 'random');
  assert.ok(!('order' in content(db)));
  delete db.order;
  assert.equal(restore(backup(db)).order, 'reviews');
  db.order = 'bad';
  assert.throws(() => restore(backup(db)), /Orden/);
});
test('Una vista por fecha local aunque se reintente, se recargue o se omitan días', () => {
  const db = init(),
    c = db.cards[0];
  const view = (at) => prepare(db, c.id, at).view;
  assert.equal(view(now).number, 1);
  assert.ok(view(now).first);
  assert.equal(db.history.length, 0);
  record(db, c, 'choice4', 0, false, now);
  assert.equal(view(now + 300000).number, 1);
  assert.ok(view(now + 300000).retry);
  record(db, c, 'choice4', 1, true, now + 300000);
  record(db, c, 'choice4', 2, true, now + 1500000);
  assert.equal(db.history.length, 3);
  const nextDay = new Date(2026, 4, 6).getTime();
  assert.equal(view(nextDay).number, 2);
  assert.equal(view(nextDay + 86400000 * 5).number, 2);
  assert.equal(prepare(restore(backup(db)), c.id, nextDay).view.number, 2);
  record(db, c, 'choice4', 0, false, nextDay);
  assert.equal(view(nextDay + 300000).number, 2);
  assert.equal(view(nextDay + 86400000).number, 3);
});

test('El límite pausa la tarjeta sin borrarla y permite retomar su programación', () => {
  const db = init(),
    c = db.cards[0];
  db.viewLimit = 2;
  const tomorrow = new Date(2026, 4, 6, 8, 30).getTime();
  const view = (at) => study({ pos: 0, ids: [c.id], item: prepare(db, c.id, at) });
  assert.match(view(now), />Nueva</);
  record(db, c, 'choice4', 2, true, now);
  assert.match(view(tomorrow), />Vista 2 de 2</);
  record(db, c, 'choice4', 0, false, tomorrow);
  assert.equal(queue(db, tomorrow + 300000)[0].c.id, c.id);
  assert.match(view(tomorrow + 300000), />Vista 2 de 2</);
  record(db, c, 'choice4', 2, true, tomorrow + 300000);
  const due = db.progress[0].due;
  assert.ok(!queue(db, due).some((i) => i.c.id === c.id));
  assert.ok(!queue(db, due, c.deck).some((i) => i.c.id === c.id));
  const copy = restore(structuredClone(backup(db)));
  assert.deepEqual(copy, db);
  copy.progress[0].unlimited = true;
  assert.equal(queue(restore(backup(copy)), due)[0].c.id, c.id);
  assert.equal(copy.history.length, 3);
  copy.progress[0].unlimited = 'true';
  assert.throws(() => restore(backup(copy)), /inválida/);
  db.viewLimit = 3;
  assert.equal(queue(db, due)[0].c.id, c.id);
  db.viewLimit = 0;
  assert.ok(view(due).includes('>Vista 3<'));
  assert.equal(queue(db, due)[0].c.id, c.id);
  db.viewLimit = -1;
  assert.throws(() => restore(backup(db)), /límite/);
  delete db.viewLimit;
  assert.equal(restore(backup(db)).viewLimit, 20);
});

test('1 día vence a la medianoche local y mantiene la etiqueta y la vista siguiente', () => {
  const db = init(),
    c = db.cards[0];
  const late = new Date(2026, 11, 31, 23, 50, 42, 123).getTime();
  const midnight = new Date(2027, 0, 1).getTime();
  const item = prepare(db, c.id, late);
  reveal(item, 'with');
  assert.match(study({ pos: 0, ids: [c.id], item }), /Bien<small>1 día<\/small>/);
  record(db, c, item.format, 2, true, late);
  assert.equal(db.progress[0].due, midnight);
  assert.equal(db.history[0].due, midnight);
  assert.ok(!queue(db, midnight - 1).some((x) => x.c.id === c.id));
  assert.equal(queue(db, midnight)[0].c.id, c.id);
  assert.equal(prepare(db, c.id, midnight).view.number, 2);
  assert.equal(schedule(null, 2, true, midnight).due, new Date(2027, 0, 2).getTime());
  assert.equal(schedule({ interval: 0 }, 2, true, late).due, midnight);
  assert.deepEqual(restore(backup(db)), db);
});

test('La medianoche solo afecta a 1 día y respeta los intervalos en minutos', () => {
  const late = new Date(2027, 0, 1, 23, 58).getTime();
  for (const [grade, correct, minutes] of [
    [0, true, 5],
    [1, true, 20],
    [2, false, 5],
  ])
    assert.equal(schedule(null, grade, correct, late).due, late + minutes * 60000);
  assert.equal(schedule(null, 3, true, late).due, new Date(2027, 0, 5, 23, 58).getTime());
  assert.equal(schedule({ interval: 1 }, 2, true, late).due, new Date(2027, 0, 3, 23, 58).getTime());
});

test('Las tarjetas anteriores de 1 día se habilitan a las 00:00 sin reescribir el respaldo', () => {
  const db = init(),
    c = db.cards[0];
  record(db, c, 'choice4', 2, true, new Date(2026, 1, 28, 23, 50).getTime());
  db.history[0].due = db.progress[0].due = new Date(2026, 2, 1, 23, 50).getTime();
  const original = structuredClone(db),
    loaded = restore(backup(db));
  const midnight = new Date(2026, 2, 1).getTime();
  assert.ok(!queue(loaded, midnight - 1).some((x) => x.c.id === c.id));
  const [review] = queue(loaded, midnight, c.deck);
  assert.equal(review.c.id, c.id);
  assert.equal(review.s.due, midnight);
  assert.deepEqual(db, original);
  assert.deepEqual(restore(backup(loaded)), original);
});
