import {
  shouldPause,
  orders,
  byId,
  branch,
  day,
  empty,
  label,
  pathOf,
  queue,
  record,
  uid,
  unique,
} from './model.js';
import { card, deck, content, backup, restore, csv, parseCSV, preview } from './transfer.js';
import { connect, save } from './storage.js';
import {
  btn,
  ib,
  esc,
  num,
  level,
  deckEditor,
  cardEditor,
  select,
  options,
  foot,
  syncForm,
} from './ui.js';
import { overview, library, results, stats, files, reviewHTML } from './views.js';
import { prepare, reveal, study } from './study.js';

const $ = (s) => document.querySelector(s),
  main = $('main'),
  dialog = $('dialog'),
  dark = matchMedia('(prefers-color-scheme:dark)');
const pages = {
  home: ['Mazos', 'stack'],
  library: ['Biblioteca', 'books'],
  stats: ['Progreso', 'stats'],
  files: ['Archivos', 'folder'],
};
let db,
  rev = 0,
  tab = 'home',
  deckId = '',
  filter = {},
  statMode = '',
  statApproach = '',
  session = null,
  plan = null,
  busy = false,
  notice;
const copy = (x) => structuredClone(x);
function message(t) {
  const elem = dialog.open ? $('#error') : $('#notice');
  elem.textContent = t;
  elem.hidden = false;
  if (dialog.open) {
    elem.scrollIntoView({ block: 'nearest' });
    return;
  }
  clearTimeout(notice);
  notice = setTimeout(() => (elem.hidden = true), 5000);
}
function modal(heading, html) {
  dialog.innerHTML =
    `<div class="row spread dialoghead"><h2 id="heading">${esc(heading)}</h2>${ib('close', 'Cerrar', 'close')}</div><div id="error" role="alert" hidden></div>` +
    html;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  if (dialog.querySelector('form')) syncForm(dialog.querySelector('form'));
}
function confirmAction(title, body, action, id = '', label = 'Eliminar') {
  modal(
    title,
    `<p>${esc(body)}</p><footer>${btn('close', 'Cancelar', '', 'soft')}${btn(action, label, '', 'red', id)}</footer>`,
  );
}
function theme() {
  const night = db.theme === 'dark' || (db.theme === 'system' && dark.matches);
  document.documentElement.dataset.theme = night ? 'dark' : 'light';
  $('meta[name="theme-color"]').content = night ? '#161620' : '#f7f7fc';
}
function render() {
  theme();
  $('header').hidden = !!session;
  if (session) {
    main.innerHTML = study(session);
    return;
  }
  $('#tools').innerHTML =
    btn('tab', 'Importar', 'upload', 'link', 'files') + ib('settings', 'Preferencias', 'settings');
  $('nav').innerHTML = Object.entries(pages)
    .map(([key, [name, k]]) =>
      btn('tab', name, k, tab === key ? 'selected' : '', key, tab === key ? 'aria-current="page"' : ''),
    )
    .join('');
  main.innerHTML =
    tab === 'home'
      ? overview(db, deckId)
      : tab === 'library'
        ? library(db, filter)
        : tab === 'stats'
          ? stats(db, deckId, statMode, statApproach)
          : files(db);
}
// Solo se guardan rutas. El historial de navegación nunca restaura una copia
// del progreso ni de las respuestas de la sesión.
const root = { page: 'home', id: '', parents: [] };
let route = root;
function showRoute(next) {
  route = next;
  dialog.close();
  $('#notice').hidden = true;
  session = null;
  tab = route.page;
  deckId = route.id;
  statMode = '';
  statApproach = '';
  filter = { deck: deckId };
  if (route.page === 'review') {
    tab = 'home';
    deckId = route.parents.at(-1);
    const ids = reviewQueue(route.id);
    if (!ids.length) return history.back();
    session = { ids, pos: 0, item: prepare(db, ids[0]), retries: 0 };
  }
  render();
  window.scrollTo(0, 0);
}
function reviewQueue(id) {
  return queue(db, Date.now(), id).map((x) => x.c.id);
}
function restoreRoute() {
  const next = history.state?.study || root;
  if (next.id && !byId(db.decks, next.id)) {
    // Un mazo eliminado puede seguir en el historial de Adelante.
    return history.back();
  }
  showRoute(next);
}
function backBy(steps) {
  return new Promise((resolve) => {
    window.addEventListener('popstate', resolve, { once: true });
    history.go(-steps);
  });
}
function go(page = 'home', id = '') {
  if (page === 'home') {
    // Los botones de regreso consumen los mismos pasos que el gesto de iOS.
    const index = route.parents.lastIndexOf(id);
    if (index >= 0) return backBy(route.parents.length - index);
  }
  if (page === route.page && id === route.id) return showRoute(route);
  // Cambiar entre pestañas secundarias ocupa un único paso de regreso.
  const push = route.page === 'home';
  const parents = push ? [...route.parents, route.id] : route.parents;
  const study = { page, id, parents };
  if (push) history.pushState({ study }, '');
  else history.replaceState({ study }, '');
  showRoute(study);
}
async function commit(next) {
  rev = await save(next, rev);
  db = next;
  dialog.close();
}
function exportFile(name, data, asCSV = false) {
  const blob = new Blob([asCSV ? '\uFEFF' + data : JSON.stringify(data, null, 2)], {
    type: asCSV ? 'text/csv;charset=utf-8' : 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name + '-' + day(Date.now()) + (asCSV ? '.csv' : '.json');
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function importText(input, isBackup = false, asCSV = false) {
  const text = input.trim();
  if (!text) throw Error('El archivo está vacío.');
  let raw;
  if (asCSV || (!isBackup && !/^[{\[]/.test(text))) raw = parseCSV(text);
  else {
    try {
      raw = JSON.parse(text);
    } catch (e) {
      throw Error('JSON no válido. Revisa comas, comillas y llaves. ' + e.message);
    }
  }
  if (isBackup) {
    const next = restore(raw);
    plan = { next };
    confirmAction(
      '¿Restaurar la copia?',
      `Se reemplazarán todos los datos de Mi estudio por ${num(next.decks.length, 'ubicación', 'ubicaciones')}, ${num(next.cards.length, 'tarjeta')} y ${num(next.history.length, 'repaso')}. Guarda una copia de tus datos actuales antes de continuar.`,
      'applyBackup',
      '',
      'Restaurar',
    );
  } else showPlan(raw);
}
function showPlan(raw, update = false) {
  const result = preview(db, raw, update);
  plan = { raw, ...result };
  modal('Vista previa', reviewHTML(plan, update));
}
function erase(ids, cardIds) {
  const next = copy(db);
  next.decks = next.decks.filter((d) => !ids.has(d.id));
  for (const k of ['cards', 'history', 'progress']) next[k] = next[k].filter((e) => !cardIds.has(e.id));
  return next;
}
async function finish() {
  const count = session.pos,
    retries = session.retries;
  await backBy(1);
  if (count)
    modal(
      'Sesión terminada',
      `<p>${num(count, 'tarjeta estudiada', 'tarjetas estudiadas')}. ${retries ? 'Tienes ' + retries + ' para volver a ver en unos minutos.' : ''}</p>
     <footer>${btn('close', 'Listo', '', 'primary')}</footer>`,
    );
}
async function action(b) {
  const { a, id } = b.dataset;
  switch (a) {
    case 'tab':
      return go(id);
    case 'close':
      return dialog.close();
    case 'settings':
      return modal(
        'Preferencias',
        `<form id="settings">
      ${select('theme', 'Apariencia', options({ system: 'Según el sistema', light: 'Claro', dark: 'Oscuro' }, db.theme))}
      ${select('order', 'Orden de las tarjetas', options(orders, db.order))}
      <div><label>Días de estudio por tarjeta<input name="viewLimit" value="${esc(db.viewLimit)}" type="number" inputmode="numeric" min="0" max="9999" required></label>
      <small>0 para estudiar sin límite. La primera vez cuenta como un día. Al llegar al límite, la tarjeta se pausa. Puedes reactivarla en Biblioteca.</small></div>
      <small>Usa los tres puntos del mazo para cambiar el límite diario compartido. En cada tema puedes ajustar su propio límite.</small>
      <p>Los datos se guardan en este navegador. En Archivos puedes descargar un respaldo con tu progreso.</p>
      ${foot('Guardar')}</form>`,
      );
    case 'deck':
      return go('home', id);
    case 'library':
      return go('library', id);
    case 'stats':
      return go('stats', id);
    case 'add':
      return modal(level(db.decks, id).create, deckEditor(db, undefined, id));
    case 'edit': {
      const d = byId(db.decks, id);
      return modal('Editar ' + level(db.decks, d.parent).name.toLowerCase(), deckEditor(db, d));
    }
    case 'card': {
      const c = b.classList.contains('item') ? byId(db.cards, id) : undefined;
      return modal(
        c ? 'Editar tarjeta' : 'Nueva tarjeta',
        cardEditor(db, c, id || filter.deck || deckId),
      );
    }
    case 'deleteDeck': {
      const ids = branch(db.decks, id),
        n = db.cards.filter((c) => ids.has(c.deck)).length;
      return confirmAction(
        '¿Eliminar «' + byId(db.decks, id).name + '»?',
        `Se eliminará todo el contenido de esta ubicación y sus niveles inferiores, con ${num(n, 'tarjeta')} y su historial. Esta acción es permanente.`,
        'eraseDeck',
        id,
      );
    }
    case 'eraseDeck': {
      const ids = branch(db.decks, id),
        parent = byId(db.decks, id).parent;
      await commit(erase(ids, new Set(db.cards.filter((c) => ids.has(c.deck)).map((c) => c.id))));
      return go('home', parent || '');
    }
    case 'deleteCard':
      return confirmAction(
        '¿Eliminar la tarjeta?',
        'Se borrarán la tarjeta y sus repasos.',
        'eraseCard',
        id,
      );
    case 'eraseCard':
      await commit(erase(new Set(), new Set([id])));
      render();
      return;
    case 'start':
      return go('review', id);
    case 'choose':
      reveal(session.item, session.item.options[Number(id)]);
      render();
      return;
    case 'unknown':
    case 'reveal':
      reveal(session.item);
      render();
      return;
    case 'quit':
      return backBy(1);
    case 'grade': {
      const active = session;
      const { c, format, correct, shown } = session.item;
      if (!shown) return;
      const next = copy(db);
      const now = Date.now(),
        { view } = session.item;
      const scheduled = record(next, c, format, Number(id), correct, now);
      await commit(next);
      if (active !== session) return render();
      if (scheduled.minutes && !shouldPause(view.limit, view.number, scheduled, day(now)))
        session.retries++;
      if (++session.pos >= session.ids.length) return finish();
      session.item = prepare(db, session.ids[session.pos]);
      render();
      window.scrollTo(0, 0);
      return;
    }
    case 'json':
    case 'csv': {
      const all = content(db),
        scope = $('[name=scope]').value;
      if (scope) {
        const ids = branch(all.decks, scope);
        all.cards = all.cards.filter((c) => ids.has(c.deck));
        all.decks = all.decks.filter((d) => ids.has(d.id));
        byId(all.decks, scope).parent = null;
      }
      if (a === 'csv' && !all.cards.length) throw Error('No hay tarjetas para exportar.');
      return exportFile('tarjetas', a === 'csv' ? csv(all.cards) : all, a === 'csv');
    }
    case 'backup':
      return exportFile('respaldo-estudio', backup(db));
    case 'applyBackup':
      await commit(plan.next);
      plan = null;
      await go();
      message('Copia restaurada.');
      return;
  }
}
async function submit(form) {
  const data = new FormData(form),
    v = Object.fromEntries(data),
    id = form.dataset.id;
  const old = form.id === 'cardForm' ? byId(db.cards, id) : null;
  const lines = (k) =>
    old?.[k]?.join('\n') === v[k]
      ? old[k]
      : v[k]
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
  switch (form.id) {
    case 'deckForm': {
      const next = copy(db);
      const d = deck(
        {
          ...v,
          id: id || uid(),
          parent: v.parent || null,
          color: +v.color,
          matchCase: !!v.matchCase,
          punctuation: !!v.punctuation,
          spaces: !!v.spaces,
          totalNew: +v.totalNew,
          totalReview: +v.totalReview,
          limitReview: +v.limitReview,
          limitNew: +v.limitNew,
          threshold: +v.threshold,
        },
        true,
      );
      if (id) Object.assign(byId(next.decks, id), d);
      else next.decks.push(d);
      pathOf(next.decks, d.id);
      if (
        next.decks.some(
          (x) => x.id !== d.id && label(x.name) === label(d.name) && x.parent === d.parent,
        )
      )
        throw Error('Ya existe ese nombre en este nivel.');
      await commit(next);
      if (!id) await go('home', d.id);
      else render();
      message('Cambios guardados.');
      return;
    }
    case 'cardForm': {
      const next = copy(db),
        flash = ['basic', 'reversible'].includes(v.type);
      const selected = unique([...(old?.modes || []), 'choice4', 'choice6', 'open']).filter(
        (k) => v[k],
      );
      const c = card({
        id: id || uid(),
        deck: v.deck,
        type: v.type,
        front: v.front,
        back: v.back,
        answers: flash ? [] : lines('answers'),
        distractors: flash ? [] : lines('distractors'),
        examples: lines('examples'),
        tags:
          old?.tags.join(', ') === v.tags
            ? old.tags
            : unique(
                v.tags
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
              ),
        source: v.source,
        translation: v.translation,
        explanation: v.explanation,
        level: v.level,
        notes: v.notes,
        manual: !flash && !!v.open && !!v.manual,
        ...(flash ? {} : { modes: selected }),
      });
      if (next.cards.some((x) => x.id !== id && x.deck === c.deck && label(x.front) === label(c.front)))
        throw Error('Ese anverso ya existe en el mazo.');
      const progress = byId(next.progress, id);
      if (progress) {
        if (v.unlimited) progress.unlimited = true;
        else delete progress.unlimited;
      }
      if (id) Object.assign(byId(next.cards, id), c);
      else next.cards.push(c);
      await commit(next);
      if (filter.tag && !db.cards.some((x) => x.tags.includes(filter.tag))) filter.tag = '';
      render();
      message('Tarjeta guardada.');
      return;
    }
    case 'settings':
      await commit({ ...db, theme: v.theme, order: v.order, viewLimit: +v.viewLimit });
      render();
      return;
    case 'written':
      if (!v.response.trim()) throw Error('Escribe una respuesta.');
      reveal(session.item, v.response);
      render();
      return;
    case 'paste':
      return importText(v.source);
    case 'confirmImport':
      await commit(plan.next);
      plan = null;
      await go();
      message('Importación completada.');
      return;
  }
}
async function perform(fn) {
  if (busy) return;
  busy = true;
  try {
    await fn();
  } catch (e) {
    message(e.message || 'No fue posible guardar los cambios.');
  } finally {
    busy = false;
  }
}
async function init() {
  const loaded = await connect();
  if (loaded) {
    db = { ...empty(), ...loaded.data };
    db.decks = db.decks.map((d) => deck(d, true));
    rev = loaded.rev;
  } else {
    const response = await fetch('./ejemplos.json');
    if (!response.ok) throw Error('Falta el contenido de inicio.');
    await commit(preview(empty(), await response.json()).next);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (b) perform(() => action(b));
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    perform(() => submit(e.target));
  });
  document.addEventListener('input', (e) => {
    if (e.target.form?.id === 'filter') {
      filter = Object.fromEntries(new FormData(e.target.form));
      $('#results').innerHTML = results(db, filter);
    }
  });
  document.addEventListener('change', (e) =>
    perform(async () => {
      const input = e.target,
        form = input.form;
      if (form?.id === 'stats') {
        const data = new FormData(form);
        deckId = data.get('deck');
        statMode = data.get('mode');
        statApproach = data.get('approach');
        render();
        return;
      }
      if (form?.id === 'confirmImport') {
        try {
          showPlan(plan.raw, input.checked);
        } catch (e) {
          input.checked = false;
          throw e;
        }
        return;
      }
      if (form) syncForm(form, input.name === 'type');
      if (input.type === 'file' && input.files.length) {
        const file = input.files[0];
        input.value = '';
        importText(await file.text(), input.id === 'restore', /\.csv$/i.test(file.name));
      }
    }),
  );
  dark.addEventListener('change', theme);
  if (!history.state?.study) history.replaceState({ study: root }, '');
  window.addEventListener('popstate', restoreRoute);
  function refresh() {
    if (!busy && !session && !dialog.open && tab === 'home' && !document.hidden) render();
  }
  // Alinear la actualización con el reloj para incluir el cambio de día.
  function refreshOnMinute() {
    setTimeout(() => {
      refreshOnMinute();
      refresh();
    }, 60000 - (Date.now() % 60000));
  }
  refreshOnMinute();
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && !session && !dialog.open) location.reload();
  });
  restoreRoute();
}
init().catch((e) => {
  main.innerHTML = `<h2>No se pudo abrir Mi estudio</h2><p>${esc(e.message)}. Comprueba que este navegador permita guardar datos y recarga la página.</p>`;
});
