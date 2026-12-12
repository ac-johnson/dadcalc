// Keyboard layout of the HP-11C, row by row.
// k: keycode, m: main label (on key top), f: gold label (above key),
// g: blue label (on the slanted front of the key), t: key style.
//   t: 'std' (black, black front), 'num' (black, tan front),
//      'f' (gold), 'g' (blue), 'enter' (tall), 'on'

const X = '<i>x</i>';
const Y = '<i>y</i>';
const SWAP = '<span class="swap">&gt;<br>&lt;</span>';

export const ROWS = [
  [
    { k: 11, m: `<span class="sqrt">√<span class="ov">${X}</span></span>`, f: 'A', g: `${X}<sup>2</sup>` },
    { k: 12, m: `<i>e</i><sup>${X}</sup>`, f: 'B', g: 'LN' },
    { k: 13, m: `10<sup>${X}</sup>`, f: 'C', g: 'LOG' },
    { k: 14, m: `${Y}<sup>${X}</sup>`, f: 'D', g: '%' },
    { k: 15, m: `<sup>1</sup>/<sub>${X}</sub>`, f: 'E', g: 'Δ%' },
    { k: 16, m: 'CHS', f: 'π', g: 'ABS' },
    { k: 7, m: '7', f: 'FIX', g: 'DEG', t: 'num' },
    { k: 8, m: '8', f: 'SCI', g: 'RAD', t: 'num' },
    { k: 9, m: '9', f: 'ENG', g: 'GRD', t: 'num' },
    { k: 10, m: '÷', f: `${X}≤${Y}`, g: `${X}&lt;0`, t: 'num op' },
  ],
  [
    { k: 21, m: 'SST', f: 'LBL', g: 'BST' },
    { k: 22, m: 'GTO', f: 'HYP', g: 'HYP<sup>−1</sup>' },
    { k: 23, m: 'SIN', f: `${X}${SWAP}(i)`, g: 'SIN<sup>−1</sup>' },
    { k: 24, m: 'COS', f: '(i)', g: 'COS<sup>−1</sup>' },
    { k: 25, m: 'TAN', f: 'I', g: 'TAN<sup>−1</sup>' },
    { k: 26, m: 'EEX', f: '→R', g: '→P' },
    { k: 4, m: '4', f: `${X}${SWAP}I`, g: 'SF', t: 'num' },
    { k: 5, m: '5', f: 'DSE', g: 'CF', t: 'num' },
    { k: 6, m: '6', f: 'ISG', g: 'F?', t: 'num' },
    { k: 20, m: '×', f: `${X}&gt;${Y}`, g: `${X}&gt;0`, t: 'num op' },
  ],
  [
    { k: 31, m: 'R/S', f: 'PSE', g: 'P/R' },
    { k: 32, m: 'GSB', f: 'Σ', g: 'RTN' },
    { k: 33, m: 'R↓', f: 'PRGM', g: 'R↑' },
    { k: 34, m: `${X}${SWAP}${Y}`, f: 'REG', g: 'RND' },
    { k: 35, m: '<span class="arrow">←</span>', f: 'PREFIX', g: `CL${X}` },
    { k: 36, m: 'ENTER', f: 'RAN #', g: `LST${X}`, t: 'enter' },
    { k: 1, m: '1', f: 'P<i>y,x</i>', g: 'C<i>y,x</i>', t: 'num' },
    { k: 2, m: '2', f: '→H.MS', g: '→H', t: 'num' },
    { k: 3, m: '3', f: '→RAD', g: '→DEG', t: 'num' },
    { k: 30, m: '−', f: `${X}≠${Y}`, g: `${X}≠0`, t: 'num op' },
  ],
  [
    { k: 41, m: 'ON', t: 'on' },
    { k: 42, m: 'f', t: 'f' },
    { k: 43, m: 'g', t: 'g' },
    { k: 44, m: 'STO', f: 'FRAC', g: 'INT' },
    { k: 45, m: 'RCL', f: 'USER', g: 'MEM' },
    null, // ENTER occupies this cell
    { k: 0, m: '0', f: `${X}!`, g: '<span class="bar">x</span>', t: 'num' },
    { k: 48, m: '<span class="dot">•</span>', f: `<span class="hat">${Y}</span>,<i>r</i>`, g: '<i>s</i>', t: 'num' },
    { k: 49, m: 'Σ+', f: 'L.R.', g: 'Σ−', t: 'num' },
    { k: 40, m: '+', f: `${X}=${Y}`, g: `${X}=0`, t: 'num op' },
  ],
];

// Physical keyboard shortcuts (for desktop use)
export const KEYBOARD = {
  '0': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
  '.': 48, ',': 48, '+': 40, '-': 30, '*': 20, '/': 10,
  Enter: 36, Backspace: 35, Delete: 35, f: 42, g: 43, s: 44, r: 45,
  c: 16, e: 26, x: 34, d: 33, q: 11, F: 42, G: 43,
};
