import {
  dailyPlan,
  viewSummary,
  label,
  day,
  unique,
  types,
  formats,
  grades,
  branch,
  byId,
  pathOf,
  track,
} from './model.js';
import { level, btn, icon, ib, esc, num, options, opt, deckOptions, select, tick } from './ui.js';

const date = (t) =>
  new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(t);
const available = (n) => num(n, 'tarjeta', 'tarjetas');
const formatName = (f) =>
  ({
    front: 'Flashcard',
    reverse: 'Reverso',
    choice4: '4 opciones',
    choice6: '6 opciones',
    open: 'Respuesta escrita',
  })[f];
export const back = (a, t) => btn(a, t, 'back', 'link');
export const title = (text, actions = '') =>
  `<div class="row section"><h2>${esc(text)}</h2><div class="row wrapline">${actions}</div></div>`;
function banner(q, total, deckId, heading, upcoming, limited) {
  const n = q.filter((x) => !x.s).length;
  const header = q.length
    ? available(q.length)
    : limited
      ? 'Límite diario alcanzado'
      : total
        ? 'Todo al día'
        : 'Empieza a estudiar';
  const subtitle = q.length
    ? num(n, 'nueva') + ' · ' + (q.length - n) + ' por repasar'
    : !total
      ? 'Crea o importa tu primera tarjeta.'
      : upcoming;
  return `<section class="banner">
    <div class="row eyebrow">${icon('calendar')}${heading}</div>
    <h2>${header}</h2><p>${esc(subtitle)}</p>
    ${q.length ? btn('start', 'Estudiar ahora', 'play', 'bright', deckId) : total ? btn('stats', 'Ver progreso', 'stats', 'bright', deckId) : btn(deckId ? 'card' : 'add', deckId ? 'Nueva tarjeta' : 'Nuevo mazo', 'plus', 'bright', deckId)}
  </section>`;
}
export function overview(db, deckId) {
  const now = Date.now(),
    plan = dailyPlan(db, now);
  const child = level(db.decks, deckId);
  const quota = deckId && plan.remaining(deckId);
  const d = byId(db.decks, deckId),
    ids = branch(db.decks, deckId);
  const cards = db.cards.filter((c) => ids.has(c.deck)),
    progress = new Map(db.progress.map((s) => [s.id, s]));
  const owned = cards.filter((c) => c.deck === deckId);
  const { items: due, limited } = plan.select(deckId);
  const current = d && level(db.decks, d.parent);
  let next = Infinity;
  for (const c of cards)
    if (!plan.views.paused.has(c.id)) next = Math.min(next, progress.get(c.id)?.due || 0);
  const sub = db.decks.filter((x) => x.parent === (deckId || null));
  const maxed = limited
    ? 'El cupo se renueva a medianoche.'
    : next === Infinity
      ? 'Todas las tarjetas están en pausa. Puedes reactivarlas en Biblioteca.'
      : 'Siguiente repaso: ' + date(next);
  return (
    (d
      ? btn(
          'deck',
          d.parent ? byId(db.decks, d.parent).name : 'Mis mazos',
          'back',
          'link',
          d.parent || '',
        ) +
        title(
          d.name,
          ib('edit', 'Ajustes ' + current.of, 'settings', d.id) +
            btn('card', 'Tarjeta', 'plus', 'primary', d.id),
        )
      : '') +
    banner(due, cards.length, deckId, d ? current.banner : 'Para hoy', maxed, limited) +
    (d
      ? `<small>Cupo restante del mazo · ${num(quota.newCards, 'nueva')} · ${num(quota.reviews, 'repaso')}</small>`
      : '') +
    title(
      d ? child.plural : 'Mis mazos',
      btn('add', d ? child.name : child.create, 'plus', 'soft', deckId),
    ) +
    `<div class="decks">${sub
      .map((x) => {
        const descendants = branch(db.decks, x.id);
        const count = cards.filter((c) => descendants.has(c.deck)).length;
        const childPlan = plan.select(x.id);
        const pending = childPlan.items.length;
        const children = db.decks.filter((y) => y.parent === x.id).length;
        const kind = level(db.decks, x.id);
        return `<article class="panel deck">
        <button data-a="deck" data-id="${x.id}" class="deckmain">
        <i class="cover tone${x.color}"></i><span class="grow"><strong>${esc(x.name)}</strong>
        <small>${esc([x.category, available(count), children ? num(children, kind.name.toLowerCase(), kind.plural.toLowerCase()) : ''].filter(Boolean).join(' · '))}</small></span></button>
        <div class="row deckend">${pending ? btn('start', pending + ' hoy', 'play', 'link', x.id) : btn('deck', childPlan.limited ? 'Límite' : count ? 'Al día' : 'Abrir', 'next', 'link', x.id)}
        ${ib('edit', 'Ajustes de ' + x.name, 'more', x.id)}</div>
      </article>`;
      })
      .join('')}</div>` +
    (d
      ? title('Tarjetas ' + current.of, btn('library', 'Buscar', 'search', 'link', d.id)) +
        cardList(db, owned, plan.views, progress)
      : !sub.length
        ? `<p class="empty">También puedes importar un archivo desde Archivos.</p>`
        : '')
  );
}
function cardList(db, cards, views, progress = new Map(db.progress.map((s) => [s.id, s]))) {
  return `<div class="list">${
    cards
      .map((c) => {
        const s = progress.get(c.id),
          status = !s
            ? 'Nueva'
            : (views.paused.has(c.id) ? 'En pausa' : s.due <= Date.now() ? 'Pendiente' : date(s.due)) +
              ' · ' +
              num(views.count(c.id), 'vista');
        return `<button class="item" data-a="card" data-id="${c.id}"><span class="grow">
      <small>${esc(pathOf(db.decks, c.deck))} · ${types[c.type]} · ${status}</small><b>${esc(c.front)}</b>
      ${c.tags.length ? `<small>${esc(c.tags.map((t) => '#' + t).join(' '))}</small>` : ''}</span>${icon('edit')}</button>`;
      })
      .join('') || '<p class="empty">No hay tarjetas aquí.</p>'
  }</div>`;
}
export function library(db, f) {
  const all = (a, s, t) =>
    opt('', t, s) +
    unique(a.filter(Boolean))
      .sort()
      .map((v) => opt(v, v, s))
      .join('');
  return (
    title(
      'Biblioteca',
      btn(db.decks.length ? 'card' : 'add', db.decks.length ? 'Tarjeta' : 'Mazo', 'plus', 'primary'),
    ) +
    `<form id="filter" role="search">
  <label class="search">${icon('search')}<input name="q" type="search" placeholder="Buscar en las tarjetas" aria-label="Buscar" value="${esc(f.q)}"></label>
  <div class="filters">
    ${select('deck', 'Ubicación', opt('', 'Todos', f.deck) + deckOptions(db.decks, f.deck))}
    ${select(
      'category',
      'Categoría',
      all(
        db.decks.map((d) => d.category),
        f.category,
        'Todas',
      ),
    )}
    ${select(
      'tag',
      'Etiqueta',
      all(
        db.cards.flatMap((c) => c.tags),
        f.tag,
        'Todas',
      ),
    )}
    ${select('type', 'Formato', opt('', 'Todos', f.type) + options(types, f.type))}
  </div>${tick('paused', 'Solo tarjetas en pausa', f.paused)}</form><div id="results">${results(db, f)}</div>`
  );
}
export function results(db, f) {
  const ids = branch(db.decks, f.deck),
    views = viewSummary(db);
  const cards = db.cards.filter(
    (c) =>
      ids.has(c.deck) &&
      (!f.paused || views.paused.has(c.id)) &&
      (!f.type || c.type === f.type) &&
      (!f.tag || c.tags.includes(f.tag)) &&
      (!f.category || byId(db.decks, c.deck).category === f.category) &&
      (!f.q || label(Object.values(c).flat().join(' ')).includes(label(f.q))),
  );
  return `<p>${available(cards.length)}</p>` + cardList(db, cards, views);
}
export function stats(db, deckId, mode, approach) {
  const ids = branch(db.decks, deckId),
    cards = db.cards.filter((c) => ids.has(c.deck)),
    current = new Map(cards.map((c) => [c.id, c]));
  const history = db.history.filter(
    (e) => current.has(e.id) && (!mode || e.format === mode) && (!approach || e.mode === approach),
  );
  const trackStats = (group, name) => {
    const attempts = history.filter((e) => track(e.format) === group),
      scored = attempts.filter((e) => e.correct !== null);
    const wins = scored.filter((e) => e.correct).length;
    return `<article class="panel stat"><h3>${name}</h3><strong>${scored.length ? Math.round((wins / scored.length) * 100) + ' %' : '—'}</strong>
      <small>${num(wins, 'acierto')} · ${num(scored.length - wins, 'error', 'errores')}</small><small>${attempts.length - scored.length} sin corrección automática</small></article>`;
  };
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    return { d, n: history.filter((e) => e.day === day(d)).length };
  });
  const max = Math.max(1, ...days.map((d) => d.n));
  return (
    title('Progreso') +
    `<form id="stats" class="two">
    ${select('deck', 'Ubicación actual', opt('', 'Todos') + deckOptions(db.decks, deckId))}
    ${select('approach', 'Modo de estudio', opt('', 'Todos') + options({ adaptive: 'Adaptativo', mixed: 'Mixto', fixed: 'Fijo' }, approach))}
    ${select('mode', 'Formato', opt('', 'Todos') + options(formats, mode))}</form>
    <div class="two">${trackStats('recognition', 'Reconocimiento')}${trackStats('recall', 'Recuperación activa')}</div>
    <section class="panel block"><h3>Últimos 7 días</h3>
    <div class="bars">${days.map(({ d, n }) => `<div>${n}<progress value="${n}" max="${max}"></progress><small>${d.toLocaleDateString('es-MX', { weekday: 'short' })}</small></div>`).join('')}</div>
    <div class="ratings">${grades.map((name, i) => `<span>${name}<b>${history.filter((e) => e.grade === i).length}</b></span>`).join('')}</div>
    <small>Valoraciones acumuladas. Los aciertos y errores se calculan solo con respuestas automáticas.</small></section>
    ${title('Historial · ' + history.length)}
    <div class="list">${
      history
        .slice()
        .reverse()
        .map(
          (
            e,
          ) => `<div class="item"><span class="grow"><small>${date(e.at)} · ${formatName(e.format)} · ${e.correct === null ? 'Manual' : e.correct ? 'Acierto' : 'Error'}</small>
    <b>${esc(current.get(e.id).front)}</b><small>${grades[e.grade]} · Próxima fecha asignada: ${date(e.due)}</small></span></div>`,
        )
        .join('') || '<p class="empty">Tus repasos aparecerán aquí.</p>'
    }</div>`
  );
}
export function files(db) {
  return (
    title('Archivos') +
    `<section class="panel block group">
    <h3>Importar tarjetas</h3>
    <label class="file">${icon('upload')} Elegir JSON o CSV<input type="file" id="file" accept=".json,.csv,application/json,text/csv"></label>
    <form id="paste"><label>O pega aquí el contenido<textarea name="source" rows="4" spellcheck="false" placeholder="JSON o CSV" required></textarea></label>
    <div class="row spread wrapline"><a href="./ejemplos.json" download>Ejemplos JSON</a><button class="primary">Vista previa</button></div></form>
    <small>Usa la <a href="./esquema.json" target="_blank" rel="noopener">especificación v1</a> o la <a href="https://github.com/AsgardAlbizo/mis-apps/blob/main/estudio/README.md" target="_blank" rel="noopener">guía para crear mazos</a>.</small>
    </section>
    <section class="panel block group">
    <h3>Exportar contenido</h3>
    ${select('scope', 'Mazo, sección o tema', opt('', 'Todos') + deckOptions(db.decks))}
    <div class="two">${btn('json', 'JSON', 'down', 'soft')}${btn('csv', 'CSV', 'down', 'soft')}</div>
    <small>JSON incluye los mazos. CSV solo incluye tarjetas y sus IDs de mazo. Ninguno incluye el historial.</small></section>
    <section class="panel block group">
    <h3>Respaldo completo</h3><small>Los datos solo se guardan en este navegador. Descarga una copia antes de borrar datos o cambiar de dispositivo.</small>
    ${btn('backup', 'Descargar respaldo', 'down', 'primary')}
    <label class="file">${icon('upload')} Restaurar respaldo<input type="file" id="restore" accept=".json,application/json"></label>
    </section>`
  );
}
export function reviewHTML(result, update) {
  const { log, next, added } = result;
  return `<form id="confirmImport"><p>${num(added, 'ubicación nueva', 'ubicaciones nuevas')} · ${num(log.filter((x) => x.status === 'Nueva').length, 'nueva')} · ${log.filter((x) => x.status === 'Actualizar').length} a actualizar · ${num(log.filter((x) => x.status.startsWith('Omitir')).length, 'omitida')}</p>
    ${tick('update', 'Actualizar tarjetas con el mismo ID', update)}
    <small>Se conserva el progreso. Otro ID con el mismo anverso dentro del mazo se omite. Los ajustes y nombres de mazos existentes se conservan.</small>
    <div class="list preview">${log.map(({ c, status }) => `<div class="item"><span class="grow"><small>${status} · ${esc(pathOf(next.decks, c.deck))} · ${esc(c.id)}</small><b>${esc(c.front)}</b><small>${esc(c.back || c.answers.join(' / '))}</small></span></div>`).join('')}</div>
    <footer><button class="primary">Confirmar importación</button></footer></form>`;
}
