import {
  shouldPause,
  day,
  currentView,
  byId,
  choices,
  pickFormat,
  formats,
  grades,
  schedule,
  recognition,
  isRight,
} from './model.js';
import { esc, btn, ib, num } from './ui.js';

export function prepare(db, cardId, now = Date.now()) {
  const c = byId(db.cards, cardId),
    deck = byId(db.decks, c.deck),
    old = byId(db.progress, c.id);
  const format = pickFormat(c, deck, old);
  return {
    c,
    view: currentView(db, c.id, now, old),
    deck,
    old,
    format,
    options: recognition(format) ? choices(c, format) : [],
    shown: false,
    answer: '',
    correct: null,
  };
}
export function reveal(state, value = '') {
  if (state.shown) return;
  const { deck, c, format } = state;
  state.shown = true;
  state.answer = value;
  if (recognition(format)) state.correct = c.answers.includes(value);
  if (format === 'open' && !c.manual) state.correct = !!value.trim() && isRight(c, value, deck);
}
function ratings(state) {
  const now = Date.now(),
    last = state.view.limit && state.view.number >= state.view.limit;
  const canRetry = !last || day(now + 300000) === day(now);
  return `<div class="gradebar"><p>¿Cómo te resultó recordarlo?</p>
    <div class="grades">${grades
      .map((label, i) => {
        const s = schedule(state.old, i, state.correct, now);
        const time = shouldPause(state.view.limit, state.view.number, s, day(now))
          ? 'Pausa'
          : s.minutes
            ? s.minutes + ' min'
            : num(s.interval, 'día');
        return `<button data-a="grade" data-id="${i}">${label}<small>${time}</small></button>`;
      })
      .join('')}</div>
    ${last ? '<small>Última vista. La tarjeta se pausará al terminar los reintentos de hoy.</small>' : ''}
    ${state.correct === false && canRetry ? '<small>El error se repasará en 5 min con cualquier valoración.</small>' : ''}</div>`;
}
function solution(s) {
  const { c, format, correct, answer } = s;
  const text = format === 'reverse' ? c.front : format === 'front' ? c.back : c.answers.join(' / ');
  const extras = [
    ['Explicación', c.explanation],
    ['Ejemplos', c.examples.join('\n')],
    ['Traducción', c.translation],
    ['Notas', c.notes],
    ['Fuente', c.source],
  ];
  return `<div class="solution reveal">
  ${answer ? `<small>Tu respuesta: ${esc(answer)}</small>` : ''}
  <strong class="${correct === null ? '' : correct ? 'good' : 'bad'}">${correct === null ? 'Solución' : correct ? 'Correcto' : 'Respuesta correcta'}</strong>
  <p class="answer">${esc(text)}</p>
  ${extras
    .filter((x) => x[1])
    .map(([label, v]) => `<small>${label}</small><p>${esc(v)}</p>`)
    .join('')}</div>`;
}
export function study(session) {
  const { pos, ids, item } = session;
  const { deck, c, format, options, shown, view } = item;
  const counter = view.first
    ? 'Nueva'
    : 'Vista ' + view.number + (view.limit ? ' de ' + view.limit : '');
  const level = c.level?.trim();
  let prompt = esc(format === 'reverse' ? c.back : c.front);
  if (c.type === 'cloze')
    prompt = prompt.replace(
      /_{3,}/,
      () => `<span class="gap">${shown ? esc(c.answers[0]) : '___'}</span>`,
    );
  const controls = recognition(format)
    ? `<div class="answers">${options.map((v, i) => btn('choose', v, '', 'option', String(i))).join('')}</div>`
    : format === 'open'
      ? `<form id="written"><input name="response" placeholder="Escribe tu respuesta" aria-label="Respuesta" autocomplete="off" autocapitalize="off" spellcheck="false" autocorrect="off" required>
    <button class="primary">${c.manual ? 'Comparar respuesta' : 'Comprobar'}</button>
    ${btn('unknown', 'No sé la respuesta', '', 'link')}</form>`
      : btn('reveal', 'Mostrar respuesta', '', 'primary wide');
  return `<div class="session">
  <div class="row spread">${ib('quit', 'Salir de la sesión', 'close')}<b>${esc(deck.name)}</b><small>${pos + 1} / ${ids.length}</small></div>
  <progress value="${pos + 1}" max="${ids.length}"></progress>
  <article class="panel exercise">
    <div class="exercise-meta">
      <small>${formats[format]}${c.manual && format === 'open' ? ' · Corrección manual' : ''}</small>
      <span class="badges"><span class="view-count" title="Una vista por día">${counter}</span>
      ${level ? `<span class="level" data-level="${esc(level)}" title="Nivel de dificultad">${esc(level)}</span>` : ''}</span>
    </div>
    <h2 dir="auto">${prompt}</h2>
    ${shown ? solution(item) : controls}
  </article>${shown ? ratings(item) : ''}</div>`;
}
