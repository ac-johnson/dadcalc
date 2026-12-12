// Display formatting for the HP-11C LCD.
// The LCD has one sign cell followed by 10 seven-segment digit cells. Each
// digit cell may carry a trailing decimal point or comma.
// Strings used here: first char is the sign (' ' or '-'), then characters;
// '.' and ',' attach to the preceding cell.

export const MAXV = 9.999999999e99;

export function group(ip) {
  let out = '';
  for (let i = 0; i < ip.length; i++) {
    if (i > 0 && (ip.length - i) % 3 === 0) out += ',';
    out += ip[i];
  }
  return out;
}

// Parse a display string into { sign, cells: [{c, p}] x10 }
export function toCells(str) {
  const sign = str[0] === '-' ? '-' : ' ';
  const cells = [];
  for (let i = 1; i < str.length; i++) {
    const ch = str[i];
    if (ch === '.' || ch === ',') {
      if (cells.length === 0) cells.push({ c: ' ', p: '' });
      cells[cells.length - 1].p = ch;
    } else {
      cells.push({ c: ch, p: '' });
    }
  }
  while (cells.length < 10) cells.push({ c: ' ', p: '' });
  return { sign, cells: cells.slice(0, 10) };
}

export function cellCount(s) {
  // number of cells a (sign-less) string occupies
  return s.replace(/[.,]/g, (m, i) => (i === 0 ? ' ' : '')).length;
}

function swapRadix(s) {
  return s.replace(/[.,]/g, (m) => (m === '.' ? ',' : '.'));
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function overflowString(sign) {
  return sign + '9.999999 99';
}

function sciString(a, n, sign) {
  const d = Math.min(n, 6);
  const [m, es] = a.toExponential(d).split('e');
  const e = parseInt(es, 10);
  if (e > 99) return overflowString(sign);
  const mant = m.includes('.') ? m : m + '.';
  return sign + mant + ' '.repeat(7 - (d + 1)) + (e < 0 ? '-' : ' ') + pad2(Math.abs(e));
}

function engString(a, n, sign) {
  const d = Math.min(n, 6);
  const [m, es] = a.toExponential(d).split('e');
  const e = parseInt(es, 10);
  if (e > 99) return overflowString(sign);
  let digits = m.replace('.', '');
  const e3 = Math.floor(e / 3) * 3;
  const shift = e - e3;
  while (digits.length < shift + 1) digits += '0';
  const mant = digits.slice(0, shift + 1) + '.' + digits.slice(shift + 1);
  const cells = digits.length;
  return sign + mant + ' '.repeat(Math.max(0, 7 - cells)) + (e3 < 0 ? '-' : ' ') + pad2(Math.abs(e3));
}

function fixString(a, n, sign) {
  if (a === 0) return ' ' + '0.' + '0'.repeat(n);
  if (a < 1e10) {
    const intDigits = a < 1 ? 1 : String(Math.floor(a)).length;
    let d = Math.max(0, Math.min(n, 10 - intDigits));
    for (;;) {
      const s = a.toFixed(d);
      const [ip, fp = ''] = s.split('.');
      if (ip.length + fp.length <= 10) {
        if (Number(s) === 0) break; // too small to show: use SCI
        return sign + group(ip) + '.' + fp;
      }
      if (d === 0) break;
      d--;
    }
  }
  return sciString(a, n, sign);
}

// Format a number for display. mode: FIX/SCI/ENG, n: 0..9
export function formatNumber(v, mode, n, comma = false) {
  if (Object.is(v, -0)) v = 0;
  const sign = v < 0 ? '-' : ' ';
  const a = Math.abs(v);
  let s;
  if (a >= MAXV) s = overflowString(sign);
  else if (mode === 'SCI') s = sciString(a, n, sign);
  else if (mode === 'ENG') s = engString(a, n, sign);
  else s = fixString(a, n, sign);
  return comma ? swapRadix(s) : s;
}

// Value of a number rounded to what the display shows (used by RND)
export function roundToDisplay(v, mode, n) {
  if (v === 0 || !isFinite(v)) return v;
  const a = Math.abs(v);
  if (a >= MAXV) return v;
  const body = formatNumber(v, mode, n).slice(1);
  const sci = body.match(/^([\d.,]+)\s*([ -])(\d\d)$/);
  const num = sci
    ? Number(sci[1].replace(/,/g, '') + 'e' + (sci[2] === '-' ? '-' : '') + sci[3])
    : Number(body.replace(/,/g, ''));
  return v < 0 ? -num : num;
}

// Digit-entry display
export function entryString(entry, comma = false) {
  let m = entry.m;
  let [ip, fp] = m.split('.');
  if (!ip) ip = '0';
  const sign = entry.neg ? '-' : ' ';
  let body;
  if (entry.e === null) {
    body = group(ip) + '.' + (fp || '');
  } else {
    // exponent shown in last 3 cells, mantissa truncated to 7 cells
    const full = toCells(' ' + group(ip) + '.' + (fp || '')).cells;
    let count = 0;
    let str = '';
    for (const c of full) {
      if (c.c === ' ' && c.p === '') break;
      if (count >= 7) break;
      str += c.c + c.p;
      count++;
    }
    body = str + ' '.repeat(7 - count) + (entry.eneg ? '-' : ' ') + entry.e.padStart(2, '0');
  }
  const s = sign + body;
  return comma ? swapRadix(s) : s;
}

// Program line: "001-42,21,11", "002- 43 11", "003-     3"
export function elementString(code) {
  if (code.length === 1) return ' ' + code; // single digit
  if (code[0] === '.') return ' ' + code; // ".3" -> blank cell with point, then 3
  return code;
}

export function lineString(n, codes) {
  const num = String(n).padStart(3, '0') + '-';
  let body = '';
  if (codes && codes.length) {
    const els = codes.map(elementString);
    body = els.length === 3 ? els.join(',') : els.join(' ');
  }
  if (!body) return ' ' + num;
  const cells = cellCount(body);
  return ' ' + num + ' '.repeat(Math.max(0, 6 - cells)) + body;
}
