// Known-answer tests for the HP-11C engine (many from the Owner's Handbook).
import { Calc } from '../js/engine.js';
import { formatNumber, lineString } from '../js/display.js';

const TOK = {
  ENTER: 36, CHS: 16, EEX: 26, '+': 40, '-': 30, '*': 20, '/': 10, '.': 48,
  f: 42, g: 43, STO: 44, RCL: 45, GTO: 22, GSB: 32, RS: 31, SST: 21, BS: 35,
  SQRT: 11, EX: 12, TENX: 13, YX: 14, INV: 15, SIN: 23, COS: 24, TAN: 25,
  RDN: 33, XY: 34, LBL: 21, ON: 41, SPLUS: 49, A: 11, B: 12, C: 13, D: 14, E: 15,
};

function keys(c, seq) {
  for (const t of seq.trim().split(/\s+/)) {
    let codes;
    if (t in TOK) codes = [TOK[t]];
    else if (/^[\d.]+$/.test(t)) codes = [...t].map((ch) => (ch === '.' ? 48 : Number(ch)));
    else if (/^k\d+$/.test(t)) codes = [Number(t.slice(1))];
    else throw new Error('bad token ' + t);
    for (const k of codes) {
      c.press(k);
      c.release();
      if (c.running) c.runAll();
    }
  }
  return c;
}

const results = [];
function near(a, b, tol = 1e-9) {
  if (b === 0) return Math.abs(a) < tol;
  return Math.abs(a - b) / Math.abs(b) < tol;
}
function test(name, fn) {
  try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, msg: e.message }); }
}
function eq(a, b, msg = '') {
  if (typeof b === 'number' ? !near(a, b) : a !== b) {
    throw new Error(`${msg} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`);
  }
}
const fresh = () => new Calc();
const disp = (c) => c.displayString();

// ---------- basic arithmetic & stack ----------
test('3 ENTER 4 + = 7', () => eq(keys(fresh(), '3 ENTER 4 +').st.x, 7));
test('chain: (12+3)*(4+5)', () => eq(keys(fresh(), '12 ENTER 3 + 4 ENTER 5 + *').st.x, 135));
test('ENTER disables lift', () => {
  const c = keys(fresh(), '5 ENTER 6');
  eq(c.st.x, 6); eq(c.st.y, 5); eq(c.st.z, 0);
});
test('constant arithmetic via T replicate', () => {
  const c = keys(fresh(), '2 ENTER ENTER ENTER 3 * * *');
  eq(c.st.x, 24);
});
test('R↓ and x⇌y', () => {
  const c = keys(fresh(), '1 ENTER 2 ENTER 3 ENTER 4 RDN');
  eq(c.st.x, 3); eq(c.st.t, 4);
  keys(c, 'XY'); eq(c.st.x, 2); eq(c.st.y, 3);
});
test('LSTx', () => eq(keys(fresh(), '12 ENTER 3 / g k36').st.x, 3));
test('CHS during entry and EEX', () => {
  const c = keys(fresh(), '6 . 0 2 EEX 2 3 ENTER');
  eq(c.st.x, 6.02e23);
  keys(c, '1 EEX 5 CHS ENTER'); eq(c.st.x, 1e-5);
});
test('backspace during entry', () => {
  const c = keys(fresh(), '1 2 3 4 5 BS BS 9');
  eq(c.st.x, 1239);
  eq(disp(c), ' 1,239.');
});
test('backspace after function clears X and disables lift', () => {
  const c = keys(fresh(), '5 ENTER 4 SQRT BS 7 +');
  eq(c.st.x, 12);
});
test('CLx disables lift', () => eq(keys(fresh(), '5 ENTER 4 g k35 9 +').st.x, 14));
test('handbook: 4 ENTER 3 →P', () => {
  const c = keys(fresh(), '4 ENTER 3 g EEX');
  eq(c.st.x, 5); eq(c.st.y, 53.13010235);
  eq(disp(c), ' 5.0000');
});

// ---------- functions ----------
test('sqrt 2', () => eq(keys(fresh(), '2 SQRT').st.x, 1.414213562));
test('x² of 12', () => eq(keys(fresh(), '12 g SQRT').st.x, 144));
test('2^10', () => eq(keys(fresh(), '2 ENTER 10 YX').st.x, 1024));
test('(-2)^3', () => eq(keys(fresh(), '2 CHS ENTER 3 YX').st.x, -8));
test('ln 10', () => eq(keys(fresh(), '10 g EX').st.x, 2.302585093));
test('log 1000', () => eq(keys(fresh(), '1000 g TENX').st.x, 3));
test('1/x', () => eq(keys(fresh(), '4 INV').st.x, 0.25));
test('pi', () => eq(keys(fresh(), 'f CHS').st.x, 3.141592654));
test('sin 30 DEG', () => eq(keys(fresh(), '30 SIN').st.x, 0.5));
test('sin 180 DEG = 0', () => eq(keys(fresh(), '180 SIN').st.x, 0));
test('cos 90 DEG = 0', () => eq(keys(fresh(), '90 COS').st.x, 0));
test('tan 45', () => eq(keys(fresh(), '45 TAN').st.x, 1));
test('RAD sin(pi/6)', () => eq(keys(fresh(), 'g 8 f CHS 6 / SIN').st.x, 0.5));
test('GRD sin 100 = 1', () => eq(keys(fresh(), 'g 9 100 SIN').st.x, 1));
test('arcsin 0.5 = 30', () => eq(keys(fresh(), '. 5 g SIN').st.x, 30));
test('HYP sin 1', () => eq(keys(fresh(), '1 f GTO SIN').st.x, 1.175201194));
test('HYP⁻¹ tan 0.5', () => eq(keys(fresh(), '. 5 g GTO TAN').st.x, 0.5493061443));
test('x! 5 = 120', () => eq(keys(fresh(), '5 f 0').st.x, 120));
test('x! 0.5 = Γ(1.5)', () => eq(keys(fresh(), '. 5 f 0').st.x, 0.8862269255));
test('x! 69', () => eq(keys(fresh(), '69 f 0').st.x, 1.711224524e98));
test('Py,x 5,2 = 20', () => eq(keys(fresh(), '5 ENTER 2 f 1').st.x, 20));
test('Cy,x 5,2 = 10', () => eq(keys(fresh(), '5 ENTER 2 g 1').st.x, 10));
test('Cy,x 52,5', () => eq(keys(fresh(), '52 ENTER 5 g 1').st.x, 2598960));
test('15% of 200', () => {
  const c = keys(fresh(), '200 ENTER 15 g YX');
  eq(c.st.x, 30); eq(c.st.y, 200);
});
test('Δ% 15.76 → 16.12', () => eq(keys(fresh(), '15.76 ENTER 16.12 g INV').st.x, 2.284263959));
test('ABS INT FRAC', () => {
  eq(keys(fresh(), '3 . 7 CHS g CHS').st.x, 3.7);
  eq(keys(fresh(), '3 . 7 CHS g STO').st.x, -3);
  eq(keys(fresh(), '3 . 7 5 f STO').st.x, 0.75);
});
test('→H.MS 1.5 = 1.3', () => eq(keys(fresh(), '1 . 5 f 2').st.x, 1.3));
test('→H 1.3 = 1.5', () => eq(keys(fresh(), '1 . 3 g 2').st.x, 1.5));
test('→H.MS 2.758 = 2.4528 (2h45m28.8s)', () => eq(keys(fresh(), '2 . 7 5 8 f 2').st.x, 2.45288));
test('→RAD / →DEG', () => {
  eq(keys(fresh(), '180 f 3').st.x, 3.141592654);
  eq(keys(fresh(), '1 g 3').st.x, 57.29577951);
});
test('→R 5, 53.1301', () => {
  const c = keys(fresh(), '53 . 1 3 0 1 0 2 3 5 ENTER 5 f EEX');
  eq(c.st.x, 3); eq(c.st.y, 4);
});
test('RND in FIX 2', () => eq(keys(fresh(), 'f 7 2 2 . 3 4 5 6 g XY').st.x, 2.35));

// ---------- errors ----------
test('1/0 Error 0, any key clears', () => {
  const c = keys(fresh(), '0 INV');
  eq(disp(c), ' Error 0');
  keys(c, 'BS'); eq(disp(c), ' 0.0000');
});
test('sqrt(-4) Error 0 keeps -4', () => {
  const c = keys(fresh(), '4 CHS SQRT');
  eq(c.error, 0); keys(c, 'BS'); eq(disp(c), '-4.0000');
});
test('SF 2 → Error 6', () => eq(keys(fresh(), 'g 4 2').error, 6));
test('GTO missing label → Error 4', () => eq(keys(fresh(), 'GTO 3').error, 4));
test('overflow shows 9.999999 99', () => {
  const c = keys(fresh(), '1 EEX 9 9 ENTER 10 *');
  eq(disp(c), ' 9.999999 99');
});
test('Error 1 storage overflow', () => eq(keys(fresh(), '9 EEX 9 9 STO 1 STO * 1').error, 1));

// ---------- storage ----------
test('STO / RCL', () => {
  const c = keys(fresh(), '42 STO 3 1 RCL 3');
  eq(c.st.x, 42); eq(c.st.y, 1);
});
test('STO .5 / RCL .5', () => eq(keys(fresh(), '7 STO . 5 0 RCL . 5').st.x, 7));
test('STO + arithmetic', () => {
  const c = keys(fresh(), '10 STO 1 5 STO + 1 3 STO * 1 RCL 1');
  eq(c.st.x, 45);
});
test('STO I and (i)', () => {
  const c = keys(fresh(), '12 STO TAN 99 STO COS RCL . 2');
  eq(c.st.x, 99);
});
test('x⇌I', () => {
  const c = keys(fresh(), '5 STO TAN 8 f 4');
  eq(c.st.x, 5); eq(c.st.I, 8);
});
test('CLEAR REG', () => eq(keys(fresh(), '5 STO 2 f XY RCL 2').st.x, 0));

// ---------- statistics ----------
test('mean, s, L.R., ŷ,r', () => {
  const c = fresh();
  // (x, y) pairs: y entered first (Y register), then x
  for (const [x, y] of [[1, 2], [2, 4.1], [3, 5.9], [4, 8.2]]) keys(c, `${y} ENTER ${x} SPLUS`);
  eq(c.st.x, 4);
  keys(c, 'g 0'); eq(c.st.x, 2.5); eq(c.st.y, 5.05);
  keys(c, 'g .'); eq(c.st.x, 1.290994449);
  keys(c, 'f SPLUS'); eq(c.st.x, -0.05); eq(c.st.y, 2.04);
  keys(c, '5 f .'); eq(c.st.x, 10.15);
});
test('Σ− corrects', () => {
  const c = keys(fresh(), '1 ENTER 2 SPLUS 3 ENTER 4 SPLUS 3 ENTER 4 g SPLUS');
  eq(c.st.x, 1); eq(c.st.regs[1], 2);
});
test('mean with n=0 → Error 2', () => eq(keys(fresh(), 'g 0').error, 2));
test('RCL Σ+', () => {
  const c = keys(fresh(), '1 ENTER 2 SPLUS 3 ENTER 4 SPLUS RCL SPLUS');
  eq(c.st.x, 6); eq(c.st.y, 4);
});

// ---------- display formatting ----------
test('FIX 4 grouping', () => eq(formatNumber(1234.5, 'FIX', 4), ' 1,234.5000'));
test('FIX negative', () => eq(formatNumber(-0.5, 'FIX', 2), '-0.50'));
test('FIX too small → SCI', () => eq(formatNumber(0.00001234, 'FIX', 4), ' 1.2340  -05'));
test('FIX too big → SCI', () => eq(formatNumber(12345678901, 'FIX', 4), ' 1.2346   10'));
test('FIX reduces decimals', () => eq(formatNumber(123456789.123, 'FIX', 4), ' 123,456,789.1'));
test('SCI 2', () => eq(formatNumber(123456, 'SCI', 2), ' 1.23     05'));
test('SCI 9 limited to 6', () => eq(formatNumber(Math.PI, 'SCI', 9), ' 3.141593 00'));
test('ENG 1', () => eq(formatNumber(12345, 'ENG', 1), ' 12.      03'));
test('ENG 3 small', () => eq(formatNumber(0.000123456, 'ENG', 3), ' 123.5   -06'));
test('FIX 0', () => eq(formatNumber(2.5, 'FIX', 0), ' 3.'));
test('zero', () => eq(formatNumber(0, 'FIX', 4), ' 0.0000'));
test('entry with exponent display', () => eq(disp(keys(fresh(), '1 . 5 EEX 1 2')), ' 1.5      12'));
test('PREFIX shows mantissa', () => {
  const c = keys(fresh(), 'f CHS');
  c.press(42); c.press(35);
  eq(disp(c), ' 3141592654');
  c.release();
  eq(disp(c), ' 3.1416');
});

// ---------- programming ----------
test('program line display', () => {
  eq(lineString(1, ['42', '21', '11']), ' 001-42,21,11');
  eq(lineString(9, ['43', '32']), ' 009- 43 32');
  eq(lineString(2, ['3']), ' 002-     3');
  eq(lineString(6, ['44', '40', '1']), ' 006-44,40, 1');
  eq(lineString(0, null), ' 000-');
});
test('keycodes recorded in program mode', () => {
  const c = keys(fresh(), 'g RS f LBL A');
  eq(disp(c), ' 001-42,21,11');
  keys(c, 'g SQRT'); eq(disp(c), ' 002- 43 11');
  keys(c, '3'); eq(disp(c), ' 003-     3');
  keys(c, 'STO + 1'); eq(disp(c), ' 004-44,40, 1');
});
test('circle area program (f A)', () => {
  const c = keys(fresh(), 'g RS f LBL A g SQRT f CHS * g GSB g RS');
  keys(c, '5 f A');
  eq(c.st.x, 78.53981634);
  eq(c.st.pc, 0);
});
test('USER mode runs A without f', () => {
  const c = keys(fresh(), 'g RS f LBL B 2 * g GSB g RS f RCL');
  keys(c, '21 B');
  eq(c.st.x, 42);
  eq(c.st.user, true);
});
test('loop with ISG sums 1..10', () => {
  // I = 1.010 ; LBL A: RCL I INT STO+0 ISG GTO A RCL 0 RTN
  const c = keys(fresh(), 'g RS f LBL A RCL TAN g STO STO + 0 f 6 GTO A RCL 0 g GSB g RS');
  keys(c, '1 . 0 1 0 STO TAN 0 STO 0 f A');
  eq(c.st.x, 55);
});
test('DSE countdown', () => {
  const c = keys(fresh(), 'g RS f LBL 1 f 5 GTO 1 RCL TAN g GSB g RS');
  keys(c, '5 STO TAN GSB 1');
  eq(c.st.x, 0);
});
test('subroutines and test (handbook style)', () => {
  // LBL A: GSB 1 GSB 1 RTN ; LBL 1: 2 * RTN   => x*4
  const c = keys(fresh(), 'g RS f LBL A GSB 1 GSB 1 g GSB f LBL 1 2 * g GSB g RS');
  keys(c, '3 f A');
  eq(c.st.x, 12);
});
test('subroutine too deep → Error 5', () => {
  const c = keys(fresh(), 'g RS f LBL 1 GSB 1 g GSB g RS');
  keys(c, 'GSB 1');
  eq(c.error, 5);
});
test('conditional: abs via x<0', () => {
  const c = keys(fresh(), 'g RS f LBL A g / CHS g GSB g RS');
  keys(c, '7 CHS f A'); eq(c.st.x, 7);
  keys(c, '9 f A'); eq(c.st.x, 9);
});
test('R/S stops and resumes', () => {
  const c = keys(fresh(), 'g RS f LBL A 1 + RS 10 * g GSB g RS');
  keys(c, '4 f A'); eq(c.st.x, 5); eq(c.running, false);
  keys(c, 'RS'); eq(c.st.x, 50);
});
test('flags', () => {
  const c = keys(fresh(), 'g RS f LBL A g 4 1 g 6 1 1 2 g GSB g RS');
  keys(c, 'f A'); eq(c.st.x, 12);
});
test('number entry in program needs ENTER between', () => {
  const c = keys(fresh(), 'g RS f LBL A 1 2 ENTER 3 + g GSB g RS');
  keys(c, 'f A'); eq(c.st.x, 15);
});
test('SST, BST, delete in program mode', () => {
  const c = keys(fresh(), 'g RS f LBL A 1 2 3');
  eq(c.st.prog.length, 4);
  keys(c, 'BS'); eq(c.st.prog.length, 3); eq(disp(c), ' 003-     2');
  keys(c, 'g SST'); eq(disp(c), ' 002-     1');
  keys(c, 'GTO . 0 0 0'); eq(disp(c), ' 000-');
  keys(c, 'SST'); eq(disp(c), ' 001-42,21,11');
});
test('GTO I with negative I = line', () => {
  const c = keys(fresh(), 'g RS f LBL A 1 g GSB 2 g GSB g RS');
  keys(c, '4 CHS STO TAN GTO TAN RS');
  eq(c.st.x, 2);
});
test('MEM display', () => {
  const c = fresh();
  c.press(43); c.press(45);
  eq(disp(c), ' P-63 r- .9');
  c.release();
});
test('memory reallocation takes R.9', () => {
  const c = keys(fresh(), '5 STO . 9 g RS');
  for (let i = 0; i < 64; i++) keys(c, '1');
  keys(c, 'g RS RCL . 9');
  eq(c.error, 3);
});
test('203 line limit → Error 4', () => {
  const c = keys(fresh(), 'g RS');
  for (let i = 0; i < 203; i++) keys(c, '1');
  eq(c.error, null);
  keys(c, '1'); eq(c.error, 4);
});
test('serialize/restore keeps program and registers', () => {
  const c = keys(fresh(), '7 STO 4 g RS f LBL A 2 * g GSB g RS');
  const d = new Calc();
  d.restore(c.serialize());
  keys(d, '21 f A');
  eq(d.st.x, 42); eq(d.st.regs[4], 7);
});
test('saving mid-entry does not end the number (3 · 5)', () => {
  const c = keys(fresh(), '3');
  c.serialize();
  keys(c, '.');
  c.serialize();
  keys(c, '5');
  eq(c.st.x, 3.5);
  eq(disp(c), ' 3.5');
});
test('restoring saved mid-entry state keeps the value', () => {
  const c = keys(fresh(), '1 ENTER 4 2');
  const d = new Calc();
  d.restore(c.serialize());
  keys(d, '+');
  eq(d.st.x, 43);
});
test('RAN# reproducible from seed', () => {
  const a = keys(fresh(), '. 5 STO ENTER f ENTER');
  const b = keys(fresh(), '5 STO ENTER f ENTER');
  eq(a.st.x, b.st.x);
  if (!(a.st.x >= 0 && a.st.x < 1)) throw new Error('RAN# out of range');
});

export default results;
