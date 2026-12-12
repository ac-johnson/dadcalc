// HP-11C calculator engine: pure logic, no DOM.
// Keys are identified by their HP keycode (row/column); digit keys use the digit.

import {
  MAXV, formatNumber, roundToDisplay, entryString, lineString, toCells,
} from './display.js';

export class CalcError extends Error {
  constructor(n) { super('Error ' + n); this.n = n; }
}

const PI = 3.141592654;
const MAX_LINES = 203;
const LABELS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'A', 'B', 'C', 'D', 'E'];
const ALPHA_KEYS = { 11: 'A', 12: 'B', 13: 'C', 14: 'D', 15: 'E' };
const ALPHA_CODE = { A: '11', B: '12', C: '13', D: '14', E: '15' };

// Primary functions (unshifted)
const PRIM = {
  11: 'sqrt', 12: 'exp', 13: 'pow10', 14: 'pow', 15: 'inv', 16: 'chs', 10: 'div',
  21: 'sst', 23: 'sin', 24: 'cos', 25: 'tan', 26: 'eex', 20: 'mul',
  31: 'rs', 33: 'rdn', 34: 'xy', 35: 'back', 36: 'enter', 30: 'sub',
  41: 'on', 48: 'dot', 49: 'splus', 40: 'add',
};
// Gold (f) functions that are complete on their own
const FOPS = {
  16: 'pi', 10: 'xley', 23: 'xexi', 26: 'toR', 4: 'xexI', 5: 'dse', 6: 'isg', 20: 'xgty',
  31: 'pse', 32: 'clsigma', 33: 'clprgm', 34: 'clreg', 35: 'prefix', 36: 'ran',
  1: 'perm', 2: 'toHMS', 3: 'toRAD', 30: 'xney', 44: 'frac', 45: 'user',
  0: 'fact', 48: 'yhat', 49: 'lr', 40: 'xeqy',
};
// Blue (g) functions that are complete on their own
const GOPS = {
  11: 'sq', 12: 'ln', 13: 'log', 14: 'pct', 15: 'dpct', 16: 'abs', 7: 'deg', 8: 'rad', 9: 'grd',
  10: 'xlt0', 21: 'bst', 23: 'asin', 24: 'acos', 25: 'atan', 26: 'toP', 20: 'xgt0',
  31: 'pr', 32: 'rtn', 33: 'rup', 34: 'rnd', 35: 'clx', 36: 'lastx',
  1: 'comb', 2: 'toH', 3: 'toDEG', 30: 'xne0', 44: 'int', 45: 'mem',
  0: 'mean', 48: 'sdev', 49: 'sminus', 40: 'xeq0',
};

// Operations that cannot be stored in a program
const NONPROG = new Set(['sst', 'bst', 'back', 'pr', 'clprgm', 'prefix', 'user', 'mem', 'on', 'gtoLine']);
// Operations that leave stack-lift status unchanged
const NEUTRAL = new Set([
  'fix', 'sci', 'eng', 'deg', 'rad', 'grd', 'sf', 'cf', 'fq', 'lbl', 'gto', 'gtoI', 'gsb', 'gsbI',
  'rtn', 'rs', 'pse', 'sst', 'bst', 'pr', 'mem', 'user', 'clprgm', 'prefix', 'gtoLine',
  'xley', 'xgty', 'xney', 'xeqy', 'xlt0', 'xgt0', 'xne0', 'xeq0', 'isg', 'dse', 'on',
]);

const isDigitKey = (k) => k >= 0 && k <= 9;
const kc = (k) => String(k); // keycode element as shown in program display

function frac(v) { return v - Math.trunc(v); }

// Lanczos approximation of Gamma
const LG = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
  1.5056327351493116e-7];
function gamma(z) {
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  z -= 1;
  let x = LG[0];
  for (let i = 1; i < 9; i++) x += LG[i] / (z + i);
  const t = z + 7.5;
  return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
}

function defaultState() {
  return {
    x: 0, y: 0, z: 0, t: 0, lastX: 0,
    regs: new Array(20).fill(0), I: 0,
    lift: true,
    angle: 'DEG',
    disp: { mode: 'FIX', n: 4 },
    user: false,
    flags: [false, false],
    seed: 0,
    prog: [],
    pc: 0,
    rets: [],
    comma: false,
  };
}

export class Calc {
  constructor() {
    this.st = defaultState();
    this.resetTransient();
  }

  resetTransient() {
    this.entry = null;     // digit entry in progress
    this.pend = null;      // prefix state
    this.error = null;     // error number, or 'Pr'
    this.running = false;
    this.prgm = false;     // program mode
    this.temp = null;      // temporary display string (SST/MEM/PREFIX while held)
    this.held = null;      // action to perform on key release
    this.overflow = false;
    this.off = false;
    this.pauseUntil = 0;
    this.skipped = false;
  }

  // ---------- persistence ----------
  // Saving must not disturb a number being typed: X already holds the
  // value typed so far, so just snapshot the state.
  serialize() {
    return JSON.stringify(this.st);
  }

  restore(json) {
    try {
      const s = JSON.parse(json);
      const d = defaultState();
      for (const k of Object.keys(d)) if (k in s) d[k] = s[k];
      if (!Array.isArray(d.regs) || d.regs.length !== 20) d.regs = new Array(20).fill(0);
      this.st = d;
      this.resetTransient();
      this.st.lift = true;
    } catch (e) {
      this.memoryReset();
    }
  }

  memoryReset() {
    const comma = this.st.comma;
    this.st = defaultState();
    this.st.comma = comma;
    this.resetTransient();
    this.error = 'Pr';
  }

  // ---------- numeric helpers ----------
  chk(v) {
    if (Number.isNaN(v)) throw new CalcError(0);
    if (!Number.isFinite(v) || Math.abs(v) > MAXV) {
      this.overflow = true;
      return v < 0 ? -MAXV : MAXV;
    }
    if (v === 0) return 0;
    if (Math.abs(v) < 1e-99) return 0;
    const r = Number(v.toPrecision(10));
    if (Math.abs(r) > MAXV) { this.overflow = true; return r < 0 ? -MAXV : MAXV; }
    return r;
  }

  liftStack() { const s = this.st; s.t = s.z; s.z = s.y; s.y = s.x; }
  dropStack() { const s = this.st; s.y = s.z; s.z = s.t; }
  push(v) { if (this.st.lift) this.liftStack(); this.st.x = v; this.st.lift = true; }

  unary(f) {
    const x = this.st.x;
    const r = this.chk(f(x));
    this.st.lastX = x; this.st.x = r; this.st.lift = true;
  }
  binary(f) {
    const { x, y } = this.st;
    const r = this.chk(f(y, x));
    this.st.lastX = x; this.st.x = r; this.dropStack(); this.st.lift = true;
  }

  // angle handling
  toRadians(v) {
    const a = this.st.angle;
    if (a === 'RAD') return v;
    return a === 'DEG' ? v * Math.PI / 180 : v * Math.PI / 200;
  }
  fromRadians(v) {
    const a = this.st.angle;
    if (a === 'RAD') return v;
    return a === 'DEG' ? v * 180 / Math.PI : v * 200 / Math.PI;
  }
  // exact quadrant handling in DEG/GRD so sin(180)=0 etc.
  quadrant(v) {
    const a = this.st.angle;
    if (a === 'RAD') return null;
    const full = a === 'DEG' ? 360 : 400;
    const q = full / 4;
    const r = ((v % full) + full) % full;
    if (r % q === 0) return r / q; // 0..3
    return null;
  }
  sin(v) {
    const q = this.quadrant(v);
    if (q !== null) return [0, 1, 0, -1][q];
    return Math.sin(this.toRadians(v));
  }
  cos(v) {
    const q = this.quadrant(v);
    if (q !== null) return [1, 0, -1, 0][q];
    return Math.cos(this.toRadians(v));
  }
  tan(v) {
    const q = this.quadrant(v);
    if (q !== null) {
      if (q === 0 || q === 2) return 0;
      return q === 1 ? Infinity : -Infinity;
    }
    return Math.tan(this.toRadians(v));
  }

  // ---------- registers ----------
  regsAvailable() {
    const n = this.st.prog.length;
    const conv = Math.max(0, Math.ceil((n - 63) / 7));
    return 20 - conv;
  }
  regIndex(r) {
    if (r === 'I') return 'I';
    let i = r;
    if (r === '(i)') {
      i = Math.trunc(Math.abs(this.st.I));
      if (i > 19) throw new CalcError(3);
    }
    if (i >= this.regsAvailable()) throw new CalcError(3);
    return i;
  }
  getReg(r) {
    const i = this.regIndex(r);
    return i === 'I' ? this.st.I : this.st.regs[i];
  }
  setReg(r, v) {
    const i = this.regIndex(r);
    if (Math.abs(v) > MAXV || !Number.isFinite(v)) throw new CalcError(1);
    const val = v === 0 ? 0 : (Math.abs(v) < 1e-99 ? 0 : Number(v.toPrecision(10)));
    if (i === 'I') this.st.I = val; else this.st.regs[i] = val;
  }
  statRegs() {
    if (this.regsAvailable() < 6) throw new CalcError(3);
    return this.st.regs;
  }

  // ---------- digit entry ----------
  startEntry() {
    if (!this.entry) {
      if (this.st.lift) this.liftStack();
      this.entry = { m: '', neg: false, e: null, eneg: false };
      this.st.lift = true;
    }
  }
  entryValue() {
    const e = this.entry;
    let m = e.m;
    if (m === '' || m === '.') m = '0';
    let s = (e.neg ? '-' : '') + m;
    if (e.e !== null) s += 'e' + (e.eneg ? '-' : '') + (e.e || '0');
    const v = parseFloat(s);
    if (!Number.isFinite(v) || Math.abs(v) > MAXV) return v < 0 ? -MAXV : MAXV;
    if (Math.abs(v) < 1e-99) return 0;
    return v;
  }
  updateEntryX() { this.st.x = this.entryValue(); }
  finalizeEntry() {
    if (!this.entry) return;
    const v = this.entryValue();
    this.entry = null;
    this.st.x = this.chk(v);
  }
  digit(d) {
    this.startEntry();
    const e = this.entry;
    if (e.e !== null) {
      e.e = (e.e + d).slice(-2);
    } else {
      const nd = e.m.replace('.', '').length;
      if (nd >= 10) return;
      e.m += String(d);
    }
    this.updateEntryX();
  }
  dot() {
    this.startEntry();
    const e = this.entry;
    if (e.e !== null || e.m.includes('.')) return;
    e.m += '.';
    this.updateEntryX();
  }
  eex() {
    if (!this.entry) {
      this.startEntry();
      this.entry.m = '1';
    }
    const e = this.entry;
    if (e.e !== null) return;
    if (e.m === '' || e.m === '.') e.m = '1';
    // mantissa limited to 7 digits once an exponent is present
    let digits = 0; let out = '';
    for (const ch of e.m) {
      if (ch !== '.') { if (digits >= 7) break; digits++; }
      out += ch;
    }
    e.m = out;
    e.e = '';
    this.updateEntryX();
  }
  chs() {
    if (this.entry) {
      const e = this.entry;
      if (e.e !== null) e.eneg = !e.eneg; else e.neg = !e.neg;
      this.updateEntryX();
      return;
    }
    this.st.x = -this.st.x;
    if (Object.is(this.st.x, -0)) this.st.x = 0;
    this.st.lift = true;
  }
  back() {
    // ← : delete last digit during entry, else clear X
    const e = this.entry;
    if (!e) { this.st.x = 0; this.st.lift = false; return; }
    if (e.e !== null) {
      if (e.e.length > 0) e.e = e.e.slice(0, -1);
      else { e.e = null; e.eneg = false; }
    } else {
      e.m = e.m.slice(0, -1);
      if (e.m === '' || e.m === '.') {
        this.entry = null; this.st.x = 0; this.st.lift = false;
        return;
      }
    }
    this.updateEntryX();
  }

  // ---------- key decoding ----------
  // Feed a keycode; returns a complete instruction object or null.
  decode(k) {
    const p = this.pend;
    if (!p) return this.decodeBase(k);
    this.pend = null;
    switch (p.s) {
      case 'f': return this.decodeF(k);
      case 'g': return this.decodeG(k);
      case 'sto': return this.decodeSto(k, p);
      case 'stoOp': return this.decodeStoOp(k, p);
      case 'stoDot': return this.decodeStoDot(k, p);
      case 'rcl': return this.decodeRcl(k, p);
      case 'gto': case 'gsb': return this.decodeBranch(k, p);
      case 'gtoLine': return this.decodeGtoLine(k, p);
      case 'lbl': return this.decodeLbl(k, p);
      case 'hyp': return this.decodeHyp(k, p);
      case 'disp': return this.decodeDisp(k, p);
      case 'flag': return this.decodeFlag(k, p);
      default: return this.decodeBase(k);
    }
  }

  decodeBase(k) {
    switch (k) {
      case 42: this.pend = { s: 'f' }; return null;
      case 43: this.pend = { s: 'g' }; return null;
      case 44: this.pend = { s: 'sto' }; return null;
      case 45: this.pend = { s: 'rcl' }; return null;
      case 22: this.pend = { s: 'gto' }; return null;
      case 32: this.pend = { s: 'gsb' }; return null;
    }
    if (isDigitKey(k)) return { op: 'digit', a: k, codes: [kc(k)] };
    if (ALPHA_KEYS[k] && this.st.user) return this.gsbAlpha(k);
    const op = PRIM[k];
    if (!op) return null;
    return { op, codes: [kc(k)] };
  }

  gsbAlpha(k) {
    return { op: 'gsb', a: ALPHA_KEYS[k], codes: ['32', kc(k)] };
  }

  decodeF(k) {
    if (k === 42) { this.pend = { s: 'f' }; return null; }
    if (k === 43) { this.pend = { s: 'g' }; return null; }
    if (ALPHA_KEYS[k]) {
      if (this.st.user) return { op: PRIM[k], codes: ['42', kc(k)] };
      return this.gsbAlpha(k);
    }
    switch (k) {
      case 7: this.pend = { s: 'disp', mode: 'FIX', key: 7 }; return null;
      case 8: this.pend = { s: 'disp', mode: 'SCI', key: 8 }; return null;
      case 9: this.pend = { s: 'disp', mode: 'ENG', key: 9 }; return null;
      case 21: this.pend = { s: 'lbl' }; return null;
      case 22: this.pend = { s: 'hyp', inv: false }; return null;
      case 24: case 25: return null; // (i) and I alone do nothing
    }
    const op = FOPS[k];
    if (!op) return null;
    return { op, codes: ['42', kc(k)] };
  }

  decodeG(k) {
    if (k === 42) { this.pend = { s: 'f' }; return null; }
    if (k === 43) { this.pend = { s: 'g' }; return null; }
    switch (k) {
      case 22: this.pend = { s: 'hyp', inv: true }; return null;
      case 4: this.pend = { s: 'flag', op: 'sf', key: 4 }; return null;
      case 5: this.pend = { s: 'flag', op: 'cf', key: 5 }; return null;
      case 6: this.pend = { s: 'flag', op: 'fq', key: 6 }; return null;
    }
    const op = GOPS[k];
    if (!op) return null;
    return { op, codes: ['43', kc(k)] };
  }

  // after STO (p.f = f pressed)
  decodeSto(k, p) {
    if (k === 42) { this.pend = { s: 'sto', f: true }; return null; }
    if (isDigitKey(k)) return { op: 'sto', a: k, codes: ['44', kc(k)] };
    if (k === 48) { this.pend = { s: 'stoDot', op: null }; return null; }
    if (k === 25) return { op: 'sto', a: 'I', codes: ['44', '25'] };
    if (k === 24) return { op: 'sto', a: '(i)', codes: ['44', '24'] };
    if (k === 36) return { op: 'stoRan', codes: ['44', '36'] };
    const ar = { 10: '/', 20: '*', 30: '-', 40: '+' }[k];
    if (ar && !p.f) { this.pend = { s: 'stoOp', op: ar, key: k }; return null; }
    return this.decodeBase(k);
  }
  decodeStoOp(k, p) {
    if (k === 42) { this.pend = p; return null; }
    const base = ['44', kc(p.key)];
    if (isDigitKey(k)) return { op: 'stoArith', f: p.op, a: k, codes: [...base, kc(k)] };
    if (k === 48) { this.pend = { s: 'stoDot', op: p.op, key: p.key }; return null; }
    if (k === 25) return { op: 'stoArith', f: p.op, a: 'I', codes: [...base, '25'] };
    if (k === 24) return { op: 'stoArith', f: p.op, a: '(i)', codes: [...base, '24'] };
    return this.decodeBase(k);
  }
  decodeStoDot(k, p) {
    if (!isDigitKey(k)) return this.decodeBase(k);
    if (p.op) return { op: 'stoArith', f: p.op, a: 10 + k, codes: ['44', kc(p.key), '.' + k] };
    if (p.rcl) return { op: 'rcl', a: 10 + k, codes: ['45', '.' + k] };
    return { op: 'sto', a: 10 + k, codes: ['44', '.' + k] };
  }
  decodeRcl(k, p) {
    if (k === 42) { this.pend = { s: 'rcl', f: true }; return null; }
    if (isDigitKey(k)) return { op: 'rcl', a: k, codes: ['45', kc(k)] };
    if (k === 48) { this.pend = { s: 'stoDot', rcl: true }; return null; }
    if (k === 25) return { op: 'rcl', a: 'I', codes: ['45', '25'] };
    if (k === 24) return { op: 'rcl', a: '(i)', codes: ['45', '24'] };
    if (k === 49) return { op: 'rclSigma', codes: ['45', '49'] };
    void p;
    return this.decodeBase(k);
  }
  decodeBranch(k, p) {
    const gsb = p.s === 'gsb';
    const code = gsb ? '32' : '22';
    const op = gsb ? 'gsb' : 'gto';
    if (k === 42) { this.pend = { s: p.s, f: true }; return null; }
    if (isDigitKey(k)) return { op, a: String(k), codes: [code, kc(k)] };
    if (ALPHA_KEYS[k]) return { op, a: ALPHA_KEYS[k], codes: [code, kc(k)] };
    if (k === 25) return { op: op + 'I', codes: [code, '25'] };
    if (k === 48 && !gsb) { this.pend = { s: 'gtoLine', d: '' }; return null; }
    return this.decodeBase(k);
  }
  decodeGtoLine(k, p) {
    if (!isDigitKey(k)) return this.decodeBase(k);
    const d = p.d + k;
    if (d.length < 3) { this.pend = { s: 'gtoLine', d }; return null; }
    return { op: 'gtoLine', a: parseInt(d, 10) };
  }
  decodeLbl(k, p) {
    if (k === 42) { this.pend = { s: 'lbl', f: true }; return null; }
    if (isDigitKey(k)) return { op: 'lbl', a: String(k), codes: ['42', '21', kc(k)] };
    if (ALPHA_KEYS[k]) return { op: 'lbl', a: ALPHA_KEYS[k], codes: ['42', '21', kc(k)] };
    void p;
    return this.decodeBase(k);
  }
  decodeHyp(k, p) {
    const fn = { 23: 'sin', 24: 'cos', 25: 'tan' }[k];
    if (!fn) return this.decodeBase(k);
    return { op: p.inv ? 'ahyp' : 'hyp', a: fn, codes: [p.inv ? '43' : '42', '22', kc(k)] };
  }
  decodeDisp(k, p) {
    if (k === 42) { this.pend = p; return null; }
    const op = p.mode.toLowerCase();
    if (isDigitKey(k)) return { op, a: k, codes: ['42', kc(p.key), kc(k)] };
    if (k === 25) return { op, a: 'I', codes: ['42', kc(p.key), '25'] };
    return this.decodeBase(k);
  }
  decodeFlag(k, p) {
    if (!isDigitKey(k)) return this.decodeBase(k);
    return { op: p.op, a: k, codes: ['43', kc(p.key), kc(k)] };
  }

  // ---------- key handling ----------
  press(k) {
    this.overflow = false;
    if (this.off) {
      if (k === 41) this.powerOn();
      return;
    }
    if (this.running) {
      // any key stops a running program
      this.running = false;
      this.pauseUntil = 0;
      return;
    }
    if (this.error !== null) {
      this.error = null;
      this.pend = null;
      return;
    }
    if (k === 41 && !this.pend) { this.powerOff(); return; }

    const instr = this.decode(k);
    if (!instr) return;
    if (this.prgm) this.programKey(instr);
    else this.runKey(instr);
  }

  release() {
    const h = this.held;
    this.held = null;
    this.temp = null;
    if (h) h();
  }

  powerOff() {
    this.finalizeEntry();
    this.off = true;
    this.pend = null;
  }
  powerOn() {
    this.off = false;
    this.prgm = false;
    this.st.lift = true;
  }

  // Program-mode key handling
  programKey(instr) {
    const s = this.st;
    switch (instr.op) {
      case 'pr': this.prgm = false; s.lift = true; return;
      case 'sst': s.pc = s.pc >= s.prog.length ? 0 : s.pc + 1; return;
      case 'bst': s.pc = s.pc === 0 ? s.prog.length : s.pc - 1; return;
      case 'back':
        if (s.pc > 0) { s.prog.splice(s.pc - 1, 1); s.pc--; }
        return;
      case 'gtoLine':
        if (instr.a > s.prog.length) { this.error = 4; return; }
        s.pc = instr.a; return;
      case 'clprgm': s.prog = []; s.pc = 0; s.rets = []; return;
      case 'mem': this.temp = this.memString(); this.held = () => {}; return;
      case 'prefix': return;
      case 'user': s.user = !s.user; return;
      case 'on': return;
    }
    if (s.prog.length >= MAX_LINES) { this.error = 4; return; }
    const stored = { ...instr };
    s.prog.splice(s.pc, 0, stored);
    s.pc++;
    // memory reallocation: registers converted to program lines are cleared
    const avail = this.regsAvailable();
    for (let i = avail; i < 20; i++) s.regs[i] = 0;
  }

  // Run-mode key handling
  runKey(instr) {
    const s = this.st;
    switch (instr.op) {
      case 'pr':
        this.finalizeEntry();
        this.prgm = true;
        return;
      case 'sst': {
        this.finalizeEntry();
        if (s.prog.length === 0) return;
        if (s.pc === 0 || s.pc > s.prog.length) s.pc = 1;
        this.temp = lineString(s.pc, s.prog[s.pc - 1].codes);
        this.held = () => this.singleStep();
        return;
      }
      case 'bst':
        this.finalizeEntry();
        s.pc = s.pc === 0 ? s.prog.length : s.pc - 1;
        this.temp = lineString(s.pc, s.pc ? s.prog[s.pc - 1].codes : null);
        this.held = () => {};
        return;
      case 'mem':
        this.temp = this.memString();
        this.held = () => {};
        return;
      case 'prefix': {
        this.finalizeEntry();
        const x = Math.abs(s.x);
        const digits = x === 0 ? '0000000000' : x.toExponential(9).split('e')[0].replace('.', '');
        this.temp = (s.x < 0 ? '-' : ' ') + digits;
        this.held = () => {};
        return;
      }
      case 'user': s.user = !s.user; return;
      case 'clprgm': this.finalizeEntry(); s.pc = 0; s.rets = []; return;
      case 'gtoLine':
        this.finalizeEntry();
        if (instr.a > s.prog.length) { this.error = 4; return; }
        s.pc = instr.a;
        return;
      case 'rs':
        this.finalizeEntry();
        this.startRun();
        return;
      case 'gsb':
      case 'gsbI':
        this.finalizeEntry();
        try {
          const line = instr.op === 'gsb' ? this.findLabel(instr.a) : this.indirectTarget();
          s.pc = line;
          s.rets = [];
          this.startRun();
        } catch (e) { this.handleError(e); }
        return;
      case 'rtn':
        this.finalizeEntry();
        s.pc = 0; s.rets = [];
        return;
    }
    try {
      this.exec(instr, false);
    } catch (e) { this.handleError(e); }
  }

  handleError(e) {
    if (e instanceof CalcError) {
      this.error = e.n;
      this.running = false;
      this.pauseUntil = 0;
    } else {
      throw e;
    }
  }

  memString() {
    const n = this.st.prog.length;
    const conv = Math.max(0, Math.ceil((n - 63) / 7));
    const free = 63 + 7 * conv - n;
    const top = 19 - conv;
    let r;
    if (top < 0) r = ' -';
    else if (top >= 10) r = '.' + (top - 10);
    else r = ' ' + top;
    return ' P-' + String(free).padStart(2, ' ') + ' r-' + (r[0] === '.' ? ' .' + r[1] : r);
  }

  // ---------- labels & branching ----------
  findLabel(l) {
    const prog = this.st.prog;
    const n = prog.length;
    const start = this.st.pc;
    for (let i = 0; i < n; i++) {
      const idx = (start + i) % n; // search downward from current line
      const ins = prog[idx];
      if (ins.op === 'lbl' && ins.a === l) return idx + 1;
    }
    throw new CalcError(4);
  }
  // GTO I / GSB I: I >= 0 selects a label, I < 0 a line number
  indirectTarget() {
    const I = Math.trunc(this.st.I);
    if (I < 0) {
      const line = -I;
      if (line > this.st.prog.length) throw new CalcError(4);
      return line;
    }
    if (I > 14) throw new CalcError(4);
    return this.findLabel(LABELS[I]);
  }

  // ---------- program execution ----------
  startRun() {
    const s = this.st;
    if (s.pc === 0) s.pc = 1;
    this.running = true;
    this.skipped = false;
  }

  // execute the line at pc; returns false when the program stops
  step() {
    const s = this.st;
    if (s.pc === 0) s.pc = 1;
    if (s.pc > s.prog.length) {
      // past end of program memory: behaves like RTN
      this.doReturn();
      return this.running;
    }
    const instr = s.prog[s.pc - 1];
    s.pc++;
    try {
      this.exec(instr, true);
    } catch (e) {
      s.pc--; // stay on the offending line
      this.handleError(e);
      return false;
    }
    if (this.overflow) { this.running = false; }
    return this.running;
  }

  doReturn() {
    const s = this.st;
    if (s.rets.length) {
      s.pc = s.rets.pop();
    } else {
      s.pc = 0;
      this.running = false;
      this.finalizeEntry();
    }
  }

  singleStep() {
    // SST in run mode: execute one line, then stop
    this.running = true;
    this.step();
    this.running = false;
    this.pauseUntil = 0;
  }

  // Run for up to maxSteps lines or until a pause/stop.
  runSlice(maxSteps = 500) {
    for (let i = 0; i < maxSteps && this.running; i++) {
      if (this.pauseUntil) return;
      this.step();
    }
    if (!this.running) this.finalizeEntry();
  }

  // For tests: run to completion, ignoring pauses
  runAll(limit = 1e6) {
    let n = 0;
    while (this.running && n++ < limit) {
      this.pauseUntil = 0;
      this.step();
    }
    if (!this.running) this.finalizeEntry();
  }

  skip() { this.st.pc++; }

  // ---------- instruction execution ----------
  exec(ins, inProgram) {
    const s = this.st;
    const op = ins.op;
    // number-entry instructions
    switch (op) {
      case 'digit': this.digit(ins.a); return;
      case 'dot': this.dot(); return;
      case 'eex': this.eex(); return;
      case 'chs': this.chs(); return;
      case 'back': this.back(); return;
    }
    this.finalizeEntry();
    const neutral = NEUTRAL.has(op);
    const before = s.lift;
    this.execOp(ins, inProgram);
    if (neutral) s.lift = before;
  }

  test(cond, inProgram) {
    if (inProgram && !cond) this.skip();
  }

  execOp(ins, inProgram) {
    const s = this.st;
    const x = s.x; const y = s.y;
    switch (ins.op) {
      // ---- arithmetic ----
      case 'add': this.binary((a, b) => a + b); break;
      case 'sub': this.binary((a, b) => a - b); break;
      case 'mul': this.binary((a, b) => a * b); break;
      case 'div': this.binary((a, b) => { if (b === 0) throw new CalcError(0); return a / b; }); break;
      case 'pow': this.binary((a, b) => {
        if (a === 0) { if (b <= 0) throw new CalcError(0); return 0; }
        if (a < 0) {
          if (!Number.isInteger(b)) throw new CalcError(0);
          const r = Math.pow(-a, b);
          return (Math.abs(b) % 2 === 1) ? -r : r;
        }
        return Math.pow(a, b);
      }); break;
      case 'sqrt': this.unary((v) => { if (v < 0) throw new CalcError(0); return Math.sqrt(v); }); break;
      case 'sq': this.unary((v) => v * v); break;
      case 'inv': this.unary((v) => { if (v === 0) throw new CalcError(0); return 1 / v; }); break;
      case 'exp': this.unary((v) => Math.exp(v)); break;
      case 'pow10': this.unary((v) => Math.pow(10, v)); break;
      case 'ln': this.unary((v) => { if (v <= 0) throw new CalcError(0); return Math.log(v); }); break;
      case 'log': this.unary((v) => { if (v <= 0) throw new CalcError(0); return Math.log10(v); }); break;
      case 'pct': {
        const r = this.chk(y * x / 100);
        s.lastX = x; s.x = r; s.lift = true; break;
      }
      case 'dpct': {
        if (y === 0) throw new CalcError(0);
        const r = this.chk((x - y) / y * 100);
        s.lastX = x; s.x = r; s.lift = true; break;
      }
      case 'abs': this.unary((v) => Math.abs(v)); break;
      case 'int': this.unary((v) => Math.trunc(v)); break;
      case 'frac': this.unary((v) => frac(v)); break;
      case 'rnd': this.unary((v) => roundToDisplay(v, s.disp.mode, s.disp.n)); break;
      case 'fact': this.unary((v) => {
        if (Number.isInteger(v)) {
          if (v < 0) throw new CalcError(0);
          if (v > 69) return Infinity;
          let r = 1;
          for (let i = 2; i <= v; i++) r *= i;
          return r;
        }
        return gamma(v + 1);
      }); break;
      case 'perm': case 'comb': this.binary((n, k) => {
        if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n || n >= 1e10) {
          throw new CalcError(0);
        }
        if (ins.op === 'perm') {
          let r = 1;
          for (let i = 0; i < k; i++) { r *= (n - i); if (r > MAXV) return Infinity; }
          return r;
        }
        const kk = Math.min(k, n - k);
        let r = 1;
        for (let i = 1; i <= kk; i++) { r = r * (n - kk + i) / i; if (r > MAXV) return Infinity; }
        return Math.round(r) === r || r > 1e15 ? r : Math.round(r);
      }); break;
      case 'pi': this.push(PI); break;

      // ---- trig ----
      case 'sin': this.unary((v) => this.sin(v)); break;
      case 'cos': this.unary((v) => this.cos(v)); break;
      case 'tan': this.unary((v) => this.tan(v)); break;
      case 'asin': this.unary((v) => { if (Math.abs(v) > 1) throw new CalcError(0); return this.fromRadians(Math.asin(v)); }); break;
      case 'acos': this.unary((v) => { if (Math.abs(v) > 1) throw new CalcError(0); return this.fromRadians(Math.acos(v)); }); break;
      case 'atan': this.unary((v) => this.fromRadians(Math.atan(v))); break;
      case 'hyp': this.unary((v) => ({ sin: Math.sinh, cos: Math.cosh, tan: Math.tanh }[ins.a])(v)); break;
      case 'ahyp': this.unary((v) => {
        if (ins.a === 'sin') return Math.asinh(v);
        if (ins.a === 'cos') { if (v < 1) throw new CalcError(0); return Math.acosh(v); }
        if (Math.abs(v) >= 1) throw new CalcError(0);
        return Math.atanh(v);
      }); break;
      case 'deg': s.angle = 'DEG'; break;
      case 'rad': s.angle = 'RAD'; break;
      case 'grd': s.angle = 'GRD'; break;
      case 'toRAD': this.unary((v) => v * Math.PI / 180); break;
      case 'toDEG': this.unary((v) => v * 180 / Math.PI); break;
      case 'toP': {
        const r = this.chk(Math.hypot(x, y));
        const th = this.chk(this.fromRadians(Math.atan2(y, x)));
        s.lastX = x; s.x = r; s.y = th; s.lift = true; break;
      }
      case 'toR': {
        const nx = this.chk(x * this.cos(y));
        const ny = this.chk(x * this.sin(y));
        s.lastX = x; s.x = nx; s.y = ny; s.lift = true; break;
      }
      case 'toHMS': this.unary((v) => {
        const sign = v < 0 ? -1 : 1;
        const tot = Math.round(Math.abs(v) * 3600 * 1e6) / 1e6;
        const H = Math.floor(tot / 3600);
        const rem = tot - H * 3600;
        const M = Math.floor(rem / 60 + 1e-12);
        const S = rem - M * 60;
        return sign * (H + M / 100 + S / 10000);
      }); break;
      case 'toH': this.unary((v) => {
        const sign = v < 0 ? -1 : 1;
        const a = Math.abs(v);
        const H = Math.trunc(a);
        const mm = Math.trunc(Number(((a - H) * 100).toPrecision(12)));
        const ss = Number((((a - H) * 100 - mm) * 100).toPrecision(12));
        return sign * (H + mm / 60 + ss / 3600);
      }); break;

      // ---- stack ----
      case 'enter': this.liftStack(); s.lift = false; break;
      case 'clx': s.x = 0; s.lift = false; break;
      case 'rdn': { const t = s.x; s.x = s.y; s.y = s.z; s.z = s.t; s.t = t; s.lift = true; break; }
      case 'rup': { const t = s.t; s.t = s.z; s.z = s.y; s.y = s.x; s.x = t; s.lift = true; break; }
      case 'xy': s.x = y; s.y = x; s.lift = true; break;
      case 'lastx': this.push(s.lastX); break;
      case 'ran': {
        s.seed = frac(9821 * s.seed + 0.211327);
        s.seed = Number(s.seed.toPrecision(10));
        this.push(s.seed);
        break;
      }
      case 'stoRan': {
        const a = Math.abs(x);
        s.seed = a === 0 ? 0 : Number((a / Math.pow(10, Math.floor(Math.log10(a)) + 1)).toPrecision(10));
        if (s.seed >= 1) s.seed = Number((s.seed / 10).toPrecision(10));
        s.lift = true;
        break;
      }

      // ---- storage ----
      case 'sto': this.setReg(ins.a, x); s.lift = true; break;
      case 'rcl': this.push(this.getReg(ins.a)); break;
      case 'stoArith': {
        const cur = this.getReg(ins.a);
        let r;
        switch (ins.f) {
          case '+': r = cur + x; break;
          case '-': r = cur - x; break;
          case '*': r = cur * x; break;
          default: if (x === 0) throw new CalcError(0); r = cur / x;
        }
        this.setReg(ins.a, r);
        s.lift = true;
        break;
      }
      case 'xexI': { const t = s.I; s.I = x; s.x = t; s.lift = true; break; }
      case 'xexi': { const t = this.getReg('(i)'); this.setReg('(i)', x); s.x = t; s.lift = true; break; }
      case 'clreg': s.regs = new Array(20).fill(0); s.I = 0; break;
      case 'rclSigma': {
        const r = this.statRegs();
        this.push(r[3]); this.push(r[1]);
        break;
      }

      // ---- statistics ----
      case 'splus': case 'sminus': {
        const r = this.statRegs();
        const sg = ins.op === 'splus' ? 1 : -1;
        const cap = (v) => (Math.abs(v) > MAXV ? Math.sign(v) * MAXV : Number(v.toPrecision(10)));
        r[0] = cap(r[0] + sg);
        r[1] = cap(r[1] + sg * x);
        r[2] = cap(r[2] + sg * x * x);
        r[3] = cap(r[3] + sg * y);
        r[4] = cap(r[4] + sg * y * y);
        r[5] = cap(r[5] + sg * x * y);
        s.lastX = x; s.x = r[0]; s.lift = false;
        break;
      }
      case 'clsigma': {
        const r = this.statRegs();
        for (let i = 0; i < 6; i++) r[i] = 0;
        s.x = s.y = s.z = s.t = 0;
        break;
      }
      case 'mean': {
        const r = this.statRegs();
        if (r[0] === 0) throw new CalcError(2);
        const mx = this.chk(r[1] / r[0]); const my = this.chk(r[3] / r[0]);
        this.push(my); this.push(mx);
        break;
      }
      case 'sdev': {
        const { n, M, N } = this.statTerms();
        const d = n * (n - 1);
        if (M / d < 0 || N / d < 0) throw new CalcError(2);
        const sx = this.chk(Math.sqrt(M / d)); const sy = this.chk(Math.sqrt(N / d));
        this.push(sy); this.push(sx);
        break;
      }
      case 'lr': {
        const { n, M, P, r } = this.statTerms();
        if (M === 0) throw new CalcError(2);
        const A = this.chk(P / M);
        const B = this.chk((M * r[3] - P * r[1]) / (n * M));
        this.push(A); this.push(B);
        break;
      }
      case 'yhat': {
        const { n, M, N, P, r } = this.statTerms();
        if (M === 0 || M * N <= 0) throw new CalcError(2);
        const yh = this.chk((M * r[3] + P * (n * x - r[1])) / (n * M));
        const rr = this.chk(P / Math.sqrt(M * N));
        s.lastX = x;
        s.x = yh;
        s.t = s.z; s.z = s.y; s.y = rr;
        s.lift = true;
        break;
      }

      // ---- display & modes ----
      case 'fix': case 'sci': case 'eng': {
        let n = ins.a;
        if (n === 'I') {
          n = Math.trunc(Math.abs(s.I));
          if (n > 9) n = 9;
        }
        s.disp = { mode: ins.op.toUpperCase(), n };
        break;
      }
      case 'sf': case 'cf': case 'fq': {
        if (ins.a > 1) throw new CalcError(6);
        if (ins.op === 'sf') s.flags[ins.a] = true;
        else if (ins.op === 'cf') s.flags[ins.a] = false;
        else this.test(s.flags[ins.a], inProgram);
        break;
      }

      // ---- tests ----
      case 'xley': this.test(x <= y, inProgram); break;
      case 'xgty': this.test(x > y, inProgram); break;
      case 'xney': this.test(x !== y, inProgram); break;
      case 'xeqy': this.test(x === y, inProgram); break;
      case 'xlt0': this.test(x < 0, inProgram); break;
      case 'xgt0': this.test(x > 0, inProgram); break;
      case 'xne0': this.test(x !== 0, inProgram); break;
      case 'xeq0': this.test(x === 0, inProgram); break;
      case 'isg': case 'dse': {
        const I = s.I;
        const sign = I < 0 ? -1 : 1;
        const a = Math.abs(I);
        let nn = sign * Math.trunc(a);
        const f5 = Math.round(frac(a) * 1e5);
        const xxx = Math.floor(f5 / 100);
        let yy = f5 % 100;
        if (yy === 0) yy = 1;
        let skip;
        if (ins.op === 'isg') { nn += yy; skip = nn > xxx; } else { nn -= yy; skip = nn <= xxx; }
        const fr = f5 / 1e5;
        s.I = Number((nn < 0 ? nn - fr : nn + fr).toPrecision(10));
        if (nn === 0 && I < 0) s.I = Number(fr.toPrecision(10));
        if (skip && inProgram) this.skip();
        break;
      }

      // ---- program control ----
      case 'lbl': break;
      case 'gto': case 'gtoI': {
        const line = ins.op === 'gto' ? this.findLabel(ins.a) : this.indirectTarget();
        s.pc = line;
        break;
      }
      case 'gsb': case 'gsbI': {
        const line = ins.op === 'gsb' ? this.findLabel(ins.a) : this.indirectTarget();
        if (inProgram) {
          if (s.rets.length >= 4) throw new CalcError(5);
          s.rets.push(s.pc);
        }
        s.pc = line;
        break;
      }
      case 'rtn': if (inProgram) this.doReturn(); else { s.pc = 0; s.rets = []; } break;
      case 'rs': if (inProgram) { this.running = false; } break;
      case 'pse': if (inProgram) this.pauseUntil = Date.now() + 1000; break;
      case 'clprgm': break;
      default: break;
    }
  }

  statTerms() {
    const r = this.statRegs();
    const n = r[0];
    if (n <= 1) throw new CalcError(2);
    const M = n * r[2] - r[1] * r[1];
    const N = n * r[4] - r[3] * r[3];
    const P = n * r[5] - r[1] * r[3];
    return { n, M, N, P, r };
  }

  // ---------- display ----------
  displayString() {
    const s = this.st;
    if (this.off) return null;
    if (this.error === 'Pr') return ' Pr Error';
    if (this.error !== null) return ' Error ' + this.error;
    if (this.temp) return this.temp;
    if (this.running && !this.pauseUntil) return ' running';
    if (this.prgm) {
      return lineString(s.pc, s.pc ? s.prog[s.pc - 1].codes : null);
    }
    if (this.entry) return entryString(this.entry, s.comma);
    return formatNumber(s.x, s.disp.mode, s.disp.n, s.comma);
  }

  display() {
    const str = this.displayString();
    const ann = {
      user: this.st.user,
      f: this.pend && this.pend.s === 'f',
      g: this.pend && this.pend.s === 'g',
      rad: this.st.angle !== 'DEG',
      grad: this.st.angle === 'GRD',
      prgm: this.prgm,
    };
    if (str === null) return { off: true, sign: ' ', cells: toCells(' ').cells, ann: {} };
    const { sign, cells } = toCells(str);
    return {
      off: false, sign, cells, ann,
      running: this.running && !this.pauseUntil,
      blink: this.overflow,
    };
  }
}
