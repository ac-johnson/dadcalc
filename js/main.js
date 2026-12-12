// UI wiring: builds the keyboard, drives the engine, persists state.
import { Calc } from './engine.js';
import { ROWS, KEYBOARD } from './keymap.js';
import { createLCD } from './lcd.js';
import { toCells } from './display.js';
import { BACK_SVG } from './back.js';

const STATE_KEY = 'dadcalc.state';
const NAME_KEY = 'dadcalc.name';

const calc = new Calc();
window.dadcalc = calc; // exposed for debugging and UI tests
const saved = localStorage.getItem(STATE_KEY);
if (saved) calc.restore(saved);

const lcdBox = document.querySelector('.lcd');
const updateLCD = createLCD(document.getElementById('lcd'));

// ---------------------------------------------------------------- keyboard
const COL_X = (i) => 59 + i * 93.4; // key centres, keyboard coordinates
const ROW_Y = [15, 119, 224, 328]; // top of each key cell (incl. gold label)
const keyEls = new Map();

function buildKeys() {
  const host = document.getElementById('keys');
  ROWS.forEach((row, r) => {
    row.forEach((def, c) => {
      if (!def) return;
      const cell = document.createElement('div');
      cell.className = 'kcell';
      cell.style.left = (COL_X(c) - 36) + 'px';
      cell.style.top = ROW_Y[r] + 'px';
      if (def.f) {
        const fl = document.createElement('div');
        fl.className = 'flabel';
        fl.innerHTML = def.f;
        cell.appendChild(fl);
      }
      const key = document.createElement('div');
      key.className = 'key ' + (def.t || 'std');
      key.dataset.k = def.k;
      key.setAttribute('role', 'button');
      key.innerHTML = `<div class="top">${def.m}</div><div class="front">${def.g || ''}</div>`;
      cell.appendChild(key);
      host.appendChild(cell);
      keyEls.set(def.k, key);
    });
  });
}
buildKeys();

// ---------------------------------------------------------------- rendering
let fakeRunUntil = 0;

function render() {
  let d = calc.display();
  const now = Date.now();
  if (!calc.running && now < fakeRunUntil && calc.error === null && !d.off) {
    const { sign, cells } = toCells(' running');
    d = { ...d, sign, cells, running: true };
  }
  updateLCD(d);
  lcdBox.classList.toggle('running', !!d.running);
  lcdBox.classList.toggle('blink', !!d.blink);
}

let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(STATE_KEY, calc.serialize()); } catch (e) { /* storage full or blocked */ }
  }, 150);
}
function saveNow() {
  try { localStorage.setItem(STATE_KEY, calc.serialize()); } catch (e) { /* ignore */ }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
window.addEventListener('pagehide', saveNow);

// ---------------------------------------------------------------- program runner
let pumping = false;
function startPump() {
  if (pumping) return;
  pumping = true;
  fakeRunUntil = Date.now() + 260; // let "running" show briefly, like the real thing
  pump();
}
function pump() {
  if (!calc.running) {
    pumping = false;
    render();
    if (Date.now() < fakeRunUntil) setTimeout(render, fakeRunUntil - Date.now() + 5);
    save();
    return;
  }
  const now = Date.now();
  if (calc.pauseUntil) {
    if (now < calc.pauseUntil) {
      render();
      setTimeout(pump, Math.min(50, calc.pauseUntil - now));
      return;
    }
    calc.pauseUntil = 0;
  }
  calc.runSlice(250);
  render();
  setTimeout(pump, 16);
}

// ---------------------------------------------------------------- input
let onHeld = false;
const vibrate = (ms) => { if (navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* ignore */ } };

function keyDown(k) {
  if (k === 41) onHeld = true;
  if (onHeld && k === 30) {
    calc.memoryReset();          // ON + − : clear continuous memory
  } else if (onHeld && k === 48) {
    calc.st.comma = !calc.st.comma; // ON + · : swap radix mark
    if (calc.off) calc.press(41);
  } else {
    calc.press(k);
  }
  vibrate(12);
  if (calc.running) startPump();
  render();
}
function keyUp(k) {
  if (k === 41) onHeld = false;
  calc.release();
  if (calc.running) startPump();
  render();
  save();
}

const activePointers = new Map();
document.getElementById('keys').addEventListener('pointerdown', (ev) => {
  const key = ev.target.closest('.key');
  if (!key) return;
  ev.preventDefault();
  try { key.setPointerCapture(ev.pointerId); } catch (e) { /* synthetic pointer */ }
  const k = Number(key.dataset.k);
  activePointers.set(ev.pointerId, key);
  key.classList.add('down');
  keyDown(k);
});
function pointerEnd(ev) {
  const key = activePointers.get(ev.pointerId);
  if (!key) return;
  activePointers.delete(ev.pointerId);
  key.classList.remove('down');
  keyUp(Number(key.dataset.k));
}
document.addEventListener('pointerup', pointerEnd);
document.addEventListener('pointercancel', pointerEnd);
document.addEventListener('contextmenu', (ev) => ev.preventDefault());

// physical keyboard (handy on a computer)
const heldKeys = new Set();
document.addEventListener('keydown', (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (!document.getElementById('sliderule').classList.contains('hidden')) return;
  const k = KEYBOARD[ev.key];
  if (k === undefined) return;
  ev.preventDefault();
  if (heldKeys.has(ev.key)) return;
  heldKeys.add(ev.key);
  keyEls.get(k)?.classList.add('down');
  keyDown(k);
});
document.addEventListener('keyup', (ev) => {
  if (!heldKeys.has(ev.key)) return;
  heldKeys.delete(ev.key);
  const k = KEYBOARD[ev.key];
  keyEls.get(k)?.classList.remove('down');
  keyUp(k);
});

// ---------------------------------------------------------------- scaling
const scaler = document.getElementById('scaler');
function fit() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const s = Math.min((vw - 12) / 1000, (vh - 12) / 640);
  scaler.style.transform = `scale(${s})`;
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 200));
fit();

// ---------------------------------------------------------------- flip
document.getElementById('backside').innerHTML = `<div class="case-back">${BACK_SVG}</div>`;
document.getElementById('flip').addEventListener('click', () => {
  document.getElementById('card').classList.toggle('flipped');
  vibrate(8);
});

// ---------------------------------------------------------------- long press helper
function longPress(el, ms, onStart, onFire, onCancel) {
  let timer = 0;
  el.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    onStart?.();
    timer = setTimeout(() => { timer = 0; onFire(); }, ms);
  });
  const cancel = () => {
    if (timer) { clearTimeout(timer); timer = 0; onCancel?.(); }
  };
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointerleave', cancel);
  el.addEventListener('pointercancel', cancel);
}

// ---------------------------------------------------------------- engraved name
// The owner's name lives only in this device's storage, never in the code.
const engraving = document.getElementById('engraving');
function showName() {
  const name = localStorage.getItem(NAME_KEY) || '';
  engraving.textContent = name.trim().replace(/\s+/, '\n');
}
const hashName = new URLSearchParams(location.hash.slice(1)).get('name');
if (hashName !== null) {
  localStorage.setItem(NAME_KEY, hashName);
  history.replaceState(null, '', location.pathname + location.search);
}
showName();
longPress(engraving, 700, null, () => {
  vibrate(20);
  const cur = localStorage.getItem(NAME_KEY) || '';
  const name = prompt('Engrave a name on the calculator:', cur);
  if (name !== null) { localStorage.setItem(NAME_KEY, name); showName(); }
});

// ---------------------------------------------------------------- secret slide rule
const badge = document.getElementById('badge');
longPress(badge, 1200,
  () => badge.classList.add('charging'),
  async () => {
    badge.classList.remove('charging');
    vibrate([30, 40, 60]);
    const { openSlideRule } = await import('./sliderule.js');
    openSlideRule();
  },
  () => badge.classList.remove('charging'));

// ---------------------------------------------------------------- PWA
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // When an updated version takes over, reload once so it's used right away.
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    saveNow();
    location.reload();
  });
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

render();

// ?view=back or ?view=rule open those views directly (handy for testing)
const view = new URLSearchParams(location.search).get('view');
if (view === 'back') document.getElementById('card').classList.add('flipped');
if (view === 'rule') import('./sliderule.js').then((m) => m.openSlideRule());
