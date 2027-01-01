import { byId, viewSummary, lineage, pathOf, prefs, formats, types, branch } from './model.js';
export const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
const icons = {
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  next: 'M9 6l6 6-6 6',
  back: 'M15 6l-6 6 6 6',
  books: 'M4 4v16M9 4v16M14 4l6 15',
  stats: 'M5 20V9M12 20V4M19 20v-7',
  stack: 'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  folder: 'M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2Z',
  settings:
    'M3 7h5m4 0h9M3 17h10m4 0h4M8 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  search: 'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  play: 'M7 4l12 8-12 8z',
  edit: 'M4 16L16 4q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4',
  check: 'M4 12l5 5L20 6',
  calendar: 'M5 5H19Q21 5 21 7V19Q21 21 19 21H5Q3 21 3 19V7Q3 5 5 5M8 3v4M16 3v4M3 10h18',
  upload: 'M12 16V3m-6 6 6-6 6 6M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  down: 'M12 3v13m-6-6 6 6 6-6M3 16v3q0 2 2 2h14q2 0 2-2v-3',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
  card: 'M3 7q0-2 2-2h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2ZM7 10h9M7 14h6',
  clock: 'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0M12 6v6l4 2',
  star: 'M12 2Q12 12 22 12Q12 12 12 22Q12 12 2 12Q12 12 12 2Z',
};
export const icon = (k) =>
  k
    ? `<svg viewBox="0 0 24 24" aria-hidden="true" width="21" height="21" fill="${k === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${k === 'more' ? 4 : 1.9}" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`
    : '';
export const btn = (a, t, k = '', cls = '', id = '', extra = '') =>
  `<button type="button" data-a="${a}" data-id="${esc(id)}" class="${cls}" ${extra}>${icon(k)}${esc(t)}</button>`;
export const ib = (a, t, k, id = '') =>
  btn(a, '', k, 'icon', id, `aria-label="${esc(t)}" title="${esc(t)}"`);
export const num = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
export const opt = (v, t, s) =>
  `<option value="${esc(v)}" ${String(v) === String(s) ? 'selected' : ''}>${esc(t)}</option>`;
export const options = (items, s) =>
  Object.entries(items)
    .map(([v, t]) => opt(v, t, s))
    .join('');
export const deckOptions = (decks, s) => decks.map((d) => opt(d.id, pathOf(decks, d.id), s)).join('');
export const select = (k, t, opts) => `<label>${t}<select name="${k}">${opts}</select></label>`;
const line = (k, t, v = '', attr = '') =>
  `<label>${t}<input name="${k}" value="${esc(v)}" ${attr}></label>`;
const area = (k, t, v = '', attr = '') =>
  `<label>${t}<textarea name="${k}" rows="2" ${attr}>${esc(Array.isArray(v) ? v.join('\n') : v)}</textarea></label>`;
export const tick = (k, t, v = false) =>
  `<label class="tick"><input type="checkbox" name="${k}" ${v ? 'checked' : ''}>${t}</label>`;
export const foot = (label, del = '', id = '') =>
  `<footer>${del ? btn(del, 'Eliminar', '', 'danger', id) : ''}<button class="primary">${label}</button></footer>`;
const levels = [
  { name: 'Mazo', plural: 'Mazos', create: 'Nuevo mazo', banner: 'En este mazo', of: 'del mazo' },
  {
    name: 'Sección',
    plural: 'Secciones',
    create: 'Nueva sección',
    banner: 'En esta sección',
    of: 'de la sección',
  },
  { name: 'Tema', plural: 'Temas', create: 'Nuevo tema', banner: 'En este tema', of: 'del tema' },
  {
    name: 'Subtema',
    plural: 'Subtemas',
    create: 'Nuevo subtema',
    banner: 'En este subtema',
    of: 'del subtema',
  },
];
export const level = (decks, parent) =>
  levels[Math.min(lineage(decks, parent).length, levels.length - 1)];
const limitField = (key, title, d) =>
  line(key, title, d[key], 'type="number" min="0" max="9999" required');
export function deckEditor(db, d = { ...prefs }, parent = '') {
  const omit = d.id ? branch(db.decks, d.id) : new Set(),
    candidates = db.decks.filter((x) => !omit.has(x.id));
  return `<form id="deckForm" data-id="${d.id || ''}">
    ${line('name', 'Nombre', d.name, 'required maxlength="140" placeholder="Ej. Inglés avanzado"')}
    ${select('parent', 'Dentro de', opt('', 'Nivel principal', '') + deckOptions(candidates, d.parent || parent))}
    ${line('category', 'Categoría', d.category ?? db.decks.find((x) => x.id === parent)?.category, 'list="categories" placeholder="Ej. Idiomas"')}
    <datalist id="categories">${db.decks.map((x) => opt(x.category, x.category)).join('')}</datalist>
    <fieldset><legend>Color de portada</legend><div class="row colors">${['Violeta', 'Verde', 'Naranja', 'Azul', 'Rosa', 'Gris'].map((v, i) => `<label><input aria-label="${v}" type="radio" name="color" value="${i}" ${i === (d.color ?? db.decks.length % 6) ? 'checked' : ''}><i class="cover tone${i}"></i></label>`).join('')}</div></fieldset>
    ${select('mode', 'Modo de estudio', options({ adaptive: 'Adaptativo', mixed: 'Mixto', fixed: 'Fijo' }, d.mode))}
    <div id="fixed">${select('fixed', 'Formato preferido', options({ default: 'Primero de cada tarjeta', ...formats }, d.fixed))}
    <small>Si no es compatible, se usa el primer formato de esa tarjeta.</small></div>
    <div id="adaptive">${line('threshold', 'Puntos para subir de nivel', d.threshold, 'type="number" min="1" max="10" required')}
    <small>4 opciones → 6 opciones → escribir. Bien y Fácil suman 1 punto. Difícil resta 1. Otra vez o un error reinician la progresión. Solo se usan formatos habilitados. Las reversibles alternan caras.</small></div>
    <small id="mixed">Se alternan los formatos de cada tarjeta en el orden configurado.</small>
    <fieldset id="shared"><legend>Límites diarios de todo el mazo</legend><div class="two">
    ${limitField('totalNew', 'Nuevas', d)}${limitField('totalReview', 'Repasos', d)}</div>
    <small>Incluyen las tarjetas de todas las secciones y temas.</small></fieldset>
    <fieldset><legend>Tarjetas guardadas aquí · por día</legend><div class="two">
    ${limitField('limitNew', 'Nuevas', d)}${limitField('limitReview', 'Repasos', d)}</div>
    <small>Solo se aplican a las tarjetas guardadas directamente aquí. También cuentan para el total del mazo.</small></fieldset>
    <details><summary>Al corregir, distinguir…</summary>
    ${tick('matchCase', 'Mayúsculas y minúsculas', d.matchCase)}
    ${tick('spaces', 'Espacios', d.spaces)}${tick('punctuation', 'Puntuación', d.punctuation)}
    <small>Sin marcar, las diferencias se ignoran. La app recorta los espacios exteriores de los datos importados.</small></details>
    ${foot('Guardar', d.id ? 'deleteDeck' : '', d.id)}</form>`;
}
export function cardEditor(db, c = {}, deckId) {
  const m = c.modes || [];
  const progress = c.id && byId(db.progress, c.id);
  const views = progress && viewSummary(db);
  return `<form id="cardForm" data-id="${c.id || ''}">
  ${
    progress
      ? `<div><small>${num(views.count(c.id), 'día de estudio', 'días de estudio')}${views.paused.has(c.id) ? ' · En pausa' : ''}</small>
  ${tick('unlimited', 'Seguir repasando sin límite', progress.unlimited)}
  ${views.paused.has(c.id) ? '<small>Marca la opción y guarda para retomar los repasos desde la fecha programada.</small>' : ''}</div>`
      : ''
  }
  ${select('deck', 'Ubicación', deckOptions(db.decks, c.deck || deckId))}
  ${select('type', 'Tipo de tarjeta', options(types, c.type))}
  ${area('front', 'Pregunta o anverso', c.front, 'required')}
  <small id="gapHelp">Escribe ___ una vez donde quieras el hueco. Ej. I agree ___ you.</small>
  <div id="flash">${area('back', 'Reverso', c.back)}</div>
  <div id="quiz" class="group">
    ${area('answers', 'Respuestas válidas · una por línea', c.answers)}
    <fieldset><legend>Formatos disponibles</legend>
    <div class="row wrapline">${['choice4', 'choice6', 'open'].map((k) => tick(k, formats[k], m.includes(k))).join('')}</div></fieldset>
    <div id="wrong">${area('distractors', 'Distractores · uno por línea', c.distractors)}
    <small>Incluye al menos 3 para cuatro opciones o 5 para seis. Se muestran en orden aleatorio.</small></div>
    <div id="manual">${tick('manual', 'Evaluar a mano la respuesta escrita', c.manual)}</div>
  </div>
  ${area('explanation', 'Explicación', c.explanation)}
  ${line('tags', 'Etiquetas separadas por comas', c.tags?.join(', '))}
  <details><summary>Ejemplos, traducción y más</summary>
  ${area('examples', 'Ejemplos · uno por línea', c.examples)}
  ${area('translation', 'Traducción', c.translation)}
  ${area('notes', 'Notas', c.notes)}
  ${line('source', 'Fuente', c.source)}${line('level', 'Nivel', c.level)}</details>
  ${foot('Guardar tarjeta', c.id ? 'deleteCard' : '', c.id)}</form>`;
}
export function syncForm(form, reset = false) {
  const q = (k) => form.elements.namedItem(k);
  const hide = (k, v) => (form.querySelector('#' + k).hidden = v);
  if (form.id === 'deckForm') {
    hide('shared', !!q('parent').value);
    for (const mode of ['mixed', 'adaptive', 'fixed']) hide(mode, q('mode').value !== mode);
  }
  if (form.id === 'cardForm') {
    const t = q('type').value,
      flash = ['basic', 'reversible'].includes(t);
    if (reset) {
      q('choice4').checked = t === 'choice' || t === 'cloze';
      q('choice6').checked = false;
      q('open').checked = t === 'open' || t === 'cloze';
    }
    hide('gapHelp', t !== 'cloze');
    hide('flash', !flash);
    hide('quiz', flash);
    hide('wrong', !q('choice4').checked && !q('choice6').checked);
    hide('manual', !q('open').checked);
  }
}
