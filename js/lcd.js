// Seven-segment LCD drawn as SVG.

const NS = 'http://www.w3.org/2000/svg';
const W = 24; // digit width
const H = 44; // digit height
const T = 4.6; // segment thickness
const PITCH = 33;
const X0 = 26; // first digit cell x
const Y0 = 8;

const SEGS = {
  a: [[2, 0], [W - 2, 0], [W - 2 - T, T], [2 + T, T]],
  d: [[2, H], [W - 2, H], [W - 2 - T, H - T], [2 + T, H - T]],
  g: [[2, H / 2], [2 + T, H / 2 - T / 2], [W - 2 - T, H / 2 - T / 2], [W - 2, H / 2], [W - 2 - T, H / 2 + T / 2], [2 + T, H / 2 + T / 2]],
  f: [[0, 2], [T, 2 + T], [T, H / 2 - T / 2 - 1], [0, H / 2 - 1]],
  e: [[0, H / 2 + 1], [T, H / 2 + T / 2 + 1], [T, H - 2 - T], [0, H - 2]],
  b: [[W, 2], [W - T, 2 + T], [W - T, H / 2 - T / 2 - 1], [W, H / 2 - 1]],
  c: [[W, H / 2 + 1], [W - T, H / 2 + T / 2 + 1], [W - T, H - 2 - T], [W, H - 2]],
};

const CHARS = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd',
  '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', ' ': '',
  E: 'afged', r: 'eg', o: 'cdeg', P: 'abefg', u: 'cde', n: 'ceg', i: 'c', g: 'abcdfg',
  A: 'abcefg', b: 'cdefg', C: 'adef', c: 'deg', d: 'bcdeg', F: 'aefg', H: 'bcefg',
  h: 'cefg', L: 'def', t: 'defg', y: 'bcdfg', U: 'bcdef', R: 'eg',
};

function poly(pts) {
  const p = document.createElementNS(NS, 'polygon');
  p.setAttribute('points', pts.map((q) => q.join(',')).join(' '));
  return p;
}

export function createLCD(svg) {
  svg.setAttribute('viewBox', `0 0 ${X0 + 10 * PITCH + 4} 74`);
  const cells = [];
  // sign cell: only a minus segment
  const sg = document.createElementNS(NS, 'g');
  sg.setAttribute('transform', `translate(6 ${Y0}) skewX(-6)`);
  const minus = poly(SEGS.g.map(([x, y]) => [x * 0.62, y]));
  minus.classList.add('seg');
  sg.appendChild(minus);
  svg.appendChild(sg);

  for (let i = 0; i < 10; i++) {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('transform', `translate(${X0 + i * PITCH} ${Y0}) skewX(-6)`);
    const segs = {};
    for (const [name, pts] of Object.entries(SEGS)) {
      const p = poly(pts);
      p.classList.add('seg');
      g.appendChild(p);
      segs[name] = p;
    }
    const dp = document.createElementNS(NS, 'rect');
    dp.setAttribute('x', W + 1.5); dp.setAttribute('y', H - 4.5);
    dp.setAttribute('width', 4.5); dp.setAttribute('height', 4.5);
    dp.classList.add('seg');
    g.appendChild(dp);
    const tail = poly([[W + 1.5, H + 0.5], [W + 6, H + 0.5], [W + 1, H + 7]]);
    tail.classList.add('seg');
    g.appendChild(tail);
    svg.appendChild(g);
    cells.push({ segs, dp, tail });
  }

  // annunciators
  const annY = Y0 + H + 17;
  const annDefs = [
    ['star', '*', 4], ['user', 'USER', X0 + 1.6 * PITCH], ['f', 'f', X0 + 3.6 * PITCH],
    ['g', 'g', X0 + 4.6 * PITCH], ['grad', 'G', X0 + 6.3 * PITCH], ['rad', 'RAD', X0 + 6.3 * PITCH + 9],
    ['prgm', 'PRGM', X0 + 8.4 * PITCH],
  ];
  const ann = {};
  for (const [key, text, x] of annDefs) {
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('x', x); t.setAttribute('y', annY);
    t.textContent = text;
    t.classList.add('ann');
    svg.appendChild(t);
    ann[key] = t;
  }

  return function update(d) {
    minus.classList.toggle('on', !d.off && d.sign === '-');
    for (let i = 0; i < 10; i++) {
      const c = d.cells[i] || { c: ' ', p: '' };
      const on = d.off ? '' : (CHARS[c.c] ?? '');
      const cell = cells[i];
      for (const [name, el] of Object.entries(cell.segs)) el.classList.toggle('on', on.includes(name));
      cell.dp.classList.toggle('on', !d.off && (c.p === '.' || c.p === ','));
      cell.tail.classList.toggle('on', !d.off && c.p === ',');
    }
    const a = d.ann || {};
    for (const k of Object.keys(ann)) ann[k].classList.toggle('on', !d.off && !!a[k]);
  };
}
