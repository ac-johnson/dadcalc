// The secret slide rule: a Mannheim-style rule with K, A, B, CI, C, D, L, S, T scales.
// Drag the slide or the cursor; drag the body to scroll when zoomed in.

const NS = 'http://www.w3.org/2000/svg';
const SL = 1500;        // scale length (C/D decade)
const X0 = 70;          // scale start inside the rule
const RW = SL + 2 * X0; // rule width
const VBH = 560;

// vertical layout
const TOP = 20;         // top of upper stator
const S1 = 170;         // slide top
const S2 = 340;         // slide bottom
const BOT = 540;        // bottom of lower stator

const TICK = [24, 18, 13, 9, 6];
const RED = '#b3261e';

const el = (name, attrs = {}, parent) => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
};

const mult = (v, m) => Math.abs(v / m - Math.round(v / m)) < 1e-6;

// Draw a scale. pos(v) -> 0..1 ; ticks: [[from,to,step]...] ; level(v) -> 0..4 ;
// label(v) -> string|null ; base y, dir (+1 ticks go down, -1 go up)
function drawScale(g, { pos, ticks, level, label, y, dir, name, right, color = '#1b1b1b', small = () => false }) {
  let d = '';
  const seen = new Set();
  for (const [a, b, step] of ticks) {
    const n = Math.round((b - a) / step);
    for (let i = 0; i <= n; i++) {
      const v = Number((a + i * step).toFixed(6));
      if (seen.has(v)) continue;
      seen.add(v);
      const p = pos(v);
      if (p < -1e-9 || p > 1 + 1e-9) continue;
      const x = X0 + p * SL;
      const h = TICK[level(v)];
      d += `M${x.toFixed(2)} ${y}v${dir * h}`;
      const lab = label(v);
      if (lab !== null && lab !== undefined) {
        const sm = small(v);
        const ty = sm
          ? (dir > 0 ? y + h + 10 : y - h - 3)
          : (dir > 0 ? y + 38 : y - 28);
        const t = el('text', {
          x: x.toFixed(2), y: ty, 'text-anchor': 'middle',
          'font-size': sm ? 10 : 15, fill: color, 'font-weight': sm ? 400 : 600,
        }, g);
        t.textContent = lab;
      }
    }
  }
  el('path', { d, stroke: color, 'stroke-width': 1.1, fill: 'none' }, g);
  const ly = dir > 0 ? y + 20 : y - 8;
  el('text', { x: 28, y: ly, 'font-size': 17, 'font-weight': 700, fill: color, 'text-anchor': 'middle' }, g).textContent = name;
  if (right) {
    el('text', { x: RW - 30, y: ly, 'font-size': 13, 'font-style': 'italic', fill: color, 'text-anchor': 'middle' }, g).textContent = right;
  }
}

// ---- scale definitions
const logDecades = (n) => (v) => Math.log10(v) / n;
function repeatDecades(segs, n) {
  const out = [];
  for (let d = 0; d < n; d++) for (const [a, b, s] of segs) out.push([a * 10 ** d, b * 10 ** d, s * 10 ** d]);
  return out;
}
const norm = (v) => v / 10 ** Math.floor(Math.log10(v) + 1e-9);

const CD_TICKS = [[1, 2, 0.01], [2, 4, 0.02], [4, 10, 0.05]];
function cdLevel(v) {
  if (mult(v, 1)) return 0;
  if (mult(v, 0.5)) return 1;
  if (mult(v, 0.1)) return v < 2 ? 1 : 2;
  if (mult(v, 0.05)) return 3;
  return 4;
}
function cdLabel(v) {
  if (mult(v, 1)) return v === 10 ? '1' : String(v);
  if (v < 2 && mult(v, 0.1)) return String(Math.round(v * 10) % 10);
  return null;
}
const cdSmall = (v) => !mult(v, 1);

const AB_TICKS = repeatDecades([[1, 2, 0.02], [2, 5, 0.05], [5, 10, 0.1]], 2);
function abLevel(v) {
  const n = norm(v);
  if (mult(n, 1)) return 0;
  if (mult(n, 0.5)) return 2;
  if (mult(n, 0.1)) return 3;
  return 4;
}
function abLabel(v) {
  const n = norm(v);
  if (v === 100) return '1';
  return mult(n, 1) ? String(Math.round(n)) : null;
}

const K_TICKS = repeatDecades([[1, 3, 0.05], [3, 6, 0.1], [6, 10, 0.2]], 3);
function kLevel(v) {
  const n = norm(v);
  if (mult(n, 1)) return 1;
  if (mult(n, 0.5)) return 3;
  return 4;
}
function kLabel(v) {
  const n = norm(v);
  if (v === 1000) return '1';
  return mult(n, 1) ? String(Math.round(n)) : null;
}

const toRad = (d) => d * Math.PI / 180;
const S_TICKS = [[5.75, 10, 0.25], [10, 20, 0.5], [20, 60, 1], [60, 80, 5], [80, 90, 10]];
const T_TICKS = [[5.75, 10, 0.25], [10, 20, 0.5], [20, 45, 1]];
function angLevel(v) {
  if (mult(v, 10)) return 0;
  if (mult(v, 5)) return 1;
  if (mult(v, 1)) return 2;
  return 4;
}
function angLabel(v) {
  if (v <= 10 && mult(v, 1)) return String(v);
  if (v > 10 && v <= 60 && mult(v, 5)) return String(v);
  if (v === 70 || v === 90) return String(v);
  return null;
}

// ---- state
let built = false;
let root; let svg; let world; let slideG; let cursorG; let readout;
const state = { slide: 0, cursor: SL * Math.log10(2), zoom: 1, pan: 0, showRead: false };

function build() {
  root = document.getElementById('sliderule');
  svg = document.getElementById('sr-svg');
  readout = document.getElementById('sr-readout');
  svg.setAttribute('viewBox', `0 0 ${RW} ${VBH}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  const defs = el('defs', {}, svg);
  defs.innerHTML = `
    <linearGradient id="sr-ivory" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fbf8ee"/><stop offset="1" stop-color="#efe9d8"/>
    </linearGradient>
    <linearGradient id="sr-slide" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f6f1e1"/><stop offset="1" stop-color="#ebe3cc"/>
    </linearGradient>
    <linearGradient id="sr-wood" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#c79a63"/><stop offset=".5" stop-color="#a87a45"/><stop offset="1" stop-color="#8b6234"/>
    </linearGradient>
    <linearGradient id="sr-metal" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#8d8d8d"/><stop offset=".5" stop-color="#e6e6e6"/><stop offset="1" stop-color="#8d8d8d"/>
    </linearGradient>
    <linearGradient id="sr-glass" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="rgba(200,225,235,.30)"/><stop offset=".5" stop-color="rgba(255,255,255,.12)"/><stop offset="1" stop-color="rgba(200,225,235,.30)"/>
    </linearGradient>
    <filter id="sr-shadow" x="-5%" y="-10%" width="110%" height="130%">
      <feDropShadow dx="0" dy="6" stdDeviation="6" flood-opacity=".45"/>
    </filter>`;

  world = el('g', {}, svg);

  // stator (body)
  const body = el('g', { id: 'sr-body', filter: 'url(#sr-shadow)' }, world);
  el('rect', { x: 0, y: TOP - 8, width: RW, height: BOT - TOP + 16, rx: 10, fill: 'url(#sr-wood)' }, body);
  el('rect', { x: 4, y: TOP, width: RW - 8, height: S1 - TOP - 2, rx: 3, fill: 'url(#sr-ivory)' }, body);
  el('rect', { x: 4, y: S2 + 2, width: RW - 8, height: BOT - S2 - 2, rx: 3, fill: 'url(#sr-ivory)' }, body);
  el('rect', { x: 0, y: S1 - 2, width: RW, height: S2 - S1 + 4, fill: '#5d4024' }, body); // groove

  const upper = el('g', {}, body);
  drawScale(upper, { pos: logDecades(3), ticks: K_TICKS, level: kLevel, label: kLabel, y: TOP + 8, dir: 1, name: 'K', right: 'x³' });
  drawScale(upper, { pos: logDecades(2), ticks: AB_TICKS, level: abLevel, label: abLabel, y: S1 - 2, dir: -1, name: 'A', right: 'x²' });
  el('text', { x: X0 + SL * Math.log10(Math.PI) / 2, y: S1 - 31, 'font-size': 13, 'text-anchor': 'middle', fill: '#1b1b1b', 'font-style': 'italic' }, upper).textContent = 'π';

  const lower = el('g', {}, body);
  drawScale(lower, { pos: logDecades(1), ticks: CD_TICKS, level: cdLevel, label: cdLabel, small: cdSmall, y: S2 + 2, dir: 1, name: 'D', right: 'x' });
  el('path', { d: `M${X0 + SL * Math.log10(Math.PI)} ${S2 + 2}v20`, stroke: '#1b1b1b', 'stroke-width': 1.4 }, lower);
  el('text', { x: X0 + SL * Math.log10(Math.PI) + 8, y: S2 + 22, 'font-size': 13, fill: '#1b1b1b', 'font-style': 'italic' }, lower).textContent = 'π';
  drawScale(lower, {
    pos: (v) => v, ticks: [[0, 1, 0.005]],
    level: (v) => (mult(v, 0.1) ? 0 : mult(v, 0.05) ? 1 : mult(v, 0.01) ? 3 : 4),
    label: (v) => (mult(v, 0.1) ? (v === 0 ? '0' : v === 1 ? '1' : '.' + Math.round(v * 10)) : null),
    y: S2 + 48, dir: 1, name: 'L', right: 'lg x',
  });
  drawScale(lower, {
    pos: (v) => Math.log10(10 * Math.sin(toRad(v))), ticks: S_TICKS, level: angLevel, label: angLabel,
    y: S2 + 94, dir: 1, name: 'S', right: 'sin', color: RED,
  });
  drawScale(lower, {
    pos: (v) => Math.log10(10 * Math.tan(toRad(v))), ticks: T_TICKS, level: angLevel, label: angLabel,
    y: S2 + 140, dir: 1, name: 'T', right: 'tan',
  });
  el('text', { x: RW / 2, y: TOP + 84, 'font-size': 12, 'text-anchor': 'middle', fill: '#8b7a5c', 'letter-spacing': 4 }, upper).textContent = 'DADCALC · MANNHEIM · No. 11';

  // slide
  slideG = el('g', { id: 'sr-slide-g', style: 'cursor: ew-resize' }, world);
  el('rect', { x: 0, y: S1, width: RW, height: S2 - S1, fill: 'url(#sr-slide)', stroke: '#b9ab8a', 'stroke-width': 1 }, slideG);
  drawScale(slideG, { pos: logDecades(2), ticks: AB_TICKS, level: abLevel, label: abLabel, y: S1 + 1, dir: 1, name: 'B', right: 'x²' });
  drawScale(slideG, {
    pos: (v) => 1 - Math.log10(v), ticks: CD_TICKS, level: cdLevel, label: cdLabel, small: cdSmall,
    y: S1 + 104, dir: -1, name: 'CI', right: '1/x', color: RED,
  });
  drawScale(slideG, { pos: logDecades(1), ticks: CD_TICKS, level: cdLevel, label: cdLabel, small: cdSmall, y: S2 - 1, dir: -1, name: 'C', right: 'x' });

  // end brackets (metal)
  for (const x of [-6, RW - 14]) {
    el('rect', { x, y: TOP - 14, width: 20, height: BOT - TOP + 28, rx: 4, fill: 'url(#sr-metal)', stroke: '#666' }, world);
  }

  // cursor
  cursorG = el('g', { id: 'sr-cursor', style: 'cursor: ew-resize' }, world);
  el('rect', { x: -42, y: TOP - 22, width: 84, height: BOT - TOP + 44, rx: 6, fill: 'url(#sr-glass)', stroke: 'rgba(80,90,100,.8)', 'stroke-width': 2 }, cursorG);
  el('rect', { x: -48, y: TOP - 28, width: 96, height: 16, rx: 4, fill: 'url(#sr-metal)', stroke: '#555' }, cursorG);
  el('rect', { x: -48, y: BOT + 12, width: 96, height: 16, rx: 4, fill: 'url(#sr-metal)', stroke: '#555' }, cursorG);
  el('line', { x1: 0, y1: TOP - 12, x2: 0, y2: BOT + 12, stroke: RED, 'stroke-width': 1.3 }, cursorG);

  setupInput();
  built = true;
}

function clampState() {
  state.slide = Math.max(-SL, Math.min(SL, state.slide));
  state.cursor = Math.max(-30, Math.min(SL + 30, state.cursor));
  const visible = RW / state.zoom;
  state.pan = Math.max(0, Math.min(RW - visible, state.pan));
}

function fmt(v) {
  return v >= 100 ? v.toFixed(1) : v >= 10 ? v.toFixed(2) : v.toFixed(3);
}

function apply() {
  clampState();
  const z = state.zoom;
  // zoom anchored to the top-left of the view, panning horizontally
  const yOff = (VBH - VBH * z) / 2;
  world.setAttribute('transform', `translate(${-state.pan * z} ${z > 1 ? yOff : 0}) scale(${z})`);
  slideG.setAttribute('transform', `translate(${state.slide} 0)`);
  cursorG.setAttribute('transform', `translate(${X0 + state.cursor} 0)`);
  if (state.showRead) {
    const p = state.cursor / SL;
    const d = 10 ** p;
    let c = 10 ** ((state.cursor - state.slide) / SL);
    while (c >= 10) c /= 10;
    while (c < 1) c *= 10;
    readout.textContent = `D ${fmt(d)}   C ${fmt(c)}   CI ${fmt(10 / c)}`;
  }
}

function setupInput() {
  let drag = null;
  svg.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    svg.setPointerCapture(ev.pointerId);
    const ctm = svg.getScreenCTM();
    const unitsPerPx = 1 / (ctm ? ctm.a : 1) / state.zoom;
    let kind = 'pan';
    if (ev.target.closest('#sr-cursor')) kind = 'cursor';
    else if (ev.target.closest('#sr-slide-g')) kind = 'slide';
    drag = { kind, x: ev.clientX, y: ev.clientY, unitsPerPx, start: { ...state } };
  });
  svg.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const dx = (ev.clientX - drag.x) * drag.unitsPerPx;
    if (drag.kind === 'cursor') state.cursor = drag.start.cursor + dx;
    else if (drag.kind === 'slide') state.slide = drag.start.slide + dx;
    else state.pan = drag.start.pan - dx;
    apply();
  });
  const end = (ev) => {
    if (drag && drag.kind === 'pan' && state.zoom === 1) {
      // swipe down on the body closes the rule
      if (ev.clientY - drag.y > 90 && Math.abs(ev.clientX - drag.x) < 60) closeSlideRule();
    }
    drag = null;
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', () => { drag = null; });

  document.getElementById('sr-close').addEventListener('click', closeSlideRule);
  document.getElementById('sr-zoom').addEventListener('click', () => {
    const centre = state.pan + RW / state.zoom / 2;
    state.zoom = state.zoom === 1 ? 2.2 : 1;
    state.pan = centre - RW / state.zoom / 2;
    apply();
  });
  document.getElementById('sr-read').addEventListener('click', () => {
    state.showRead = !state.showRead;
    readout.classList.toggle('hidden', !state.showRead);
    apply();
  });
  document.getElementById('sr-reset').addEventListener('click', () => {
    Object.assign(state, { slide: 0, cursor: SL * Math.log10(2), zoom: 1, pan: 0 });
    apply();
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !root.classList.contains('hidden')) closeSlideRule();
  });
}

export function openSlideRule() {
  if (!built) build();
  apply();
  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');
  void root.getBoundingClientRect(); // reflow so the slide-in transition runs
  root.classList.add('open');
}

export function closeSlideRule() {
  root.classList.remove('open');
  root.setAttribute('aria-hidden', 'true');
  setTimeout(() => root.classList.add('hidden'), 450);
}
