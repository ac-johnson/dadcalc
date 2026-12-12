// The back of the calculator, drawn as SVG (1000 x 640 design units).

const C = '#d9d8d2'; // silver print
const F = 'font-family="Arial, Helvetica, sans-serif"';

function box(x, y, w, h, extra = '') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${C}" stroke-width="2" ${extra}/>`;
}
function text(x, y, s, size = 14, extra = '') {
  return `<text x="${x}" y="${y}" ${F} font-size="${size}" fill="${C}" ${extra}>${s}</text>`;
}
function keybox(x, y, label, w = 34) {
  return `<rect x="${x}" y="${y - 13}" width="${w}" height="17" rx="2" fill="none" stroke="${C}" stroke-width="1.5"/>`
    + text(x + w / 2, y, label, 12, 'text-anchor="middle" font-weight="700"');
}

function batteries() {
  let s = '';
  for (let i = 0; i < 3; i++) {
    const x = 162 + i * 52;
    s += `<path d="M${x} 150 h28 q16 0 16 40 q0 40 -16 40 h-28 z" fill="none" stroke="${C}" stroke-width="2.5"/>`;
    s += `<path d="M${x + 28} 158 q10 0 10 32 q0 32 -10 32" fill="none" stroke="${C}" stroke-width="1.5"/>`;
  }
  s += text(268, 196, '#1', 12, 'font-weight="700"');
  return s;
}

function conversions() {
  const rows = [
    ['cm ÷ 2.54', 'in'], ['kg × 2.204622622', 'lbm'], ['ℓ ÷ 3.785411784', 'gal'], ['°C × 1.8 + 32', '°F'],
  ];
  let s = box(345, 92, 290, 112);
  rows.forEach(([a, b], i) => {
    const y = 92 + i * 28;
    if (i) s += `<line x1="345" y1="${y}" x2="635" y2="${y}" stroke="${C}" stroke-width="1.5"/>`;
    s += text(355, y + 20, a, 15, 'font-weight="700"');
    s += text(592, y + 20, '→ ' + b, 15, 'font-weight="700" text-anchor="end"');
    s += text(625, y + 20, '', 15);
  });
  return s;
}

function sigmaBox() {
  const rows = [
    ['<tspan font-style="italic">n</tspan>', 'R<tspan font-size="10" dy="3">0</tspan>'],
    ['Σ<tspan font-style="italic">x</tspan>', 'R<tspan font-size="10" dy="3">1</tspan>'],
    ['Σ<tspan font-style="italic">x</tspan><tspan font-size="10" dy="-6">2</tspan>', 'R<tspan font-size="10" dy="3">2</tspan>'],
    ['Σ<tspan font-style="italic">y</tspan>', 'R<tspan font-size="10" dy="3">3</tspan>'],
    ['Σ<tspan font-style="italic">y</tspan><tspan font-size="10" dy="-6">2</tspan>', 'R<tspan font-size="10" dy="3">4</tspan>'],
    ['Σ<tspan font-style="italic">xy</tspan>', 'R<tspan font-size="10" dy="3">5</tspan>'],
  ];
  let s = box(48, 238, 112, 190);
  s += `<line x1="48" y1="264" x2="160" y2="264" stroke="${C}" stroke-width="1.5"/>`;
  s += text(104, 257, 'Σ', 17, 'text-anchor="middle" font-weight="700"');
  rows.forEach(([a, b], i) => {
    const y = 288 + i * 26;
    s += text(92, y, a, 15, 'text-anchor="end" font-weight="700"');
    s += text(97, y, '→', 15, 'font-weight="700"');
    s += text(120, y, b, 15, 'font-weight="700"');
  });
  return s;
}

function functionTable() {
  const X0 = 186; const Y0 = 236; const RH = 33;
  const cx = [186, 262, 358, 446];
  const rows = [
    ['→P', '<tspan font-style="italic">r</tspan>', '<tspan font-style="italic">θ</tspan>'],
    ['→R', '<tspan font-style="italic">x</tspan>', '<tspan font-style="italic">y</tspan>'],
    ['x̄', 'x̄', 'ȳ'],
    ['s', '<tspan font-style="italic">s</tspan><tspan font-size="10" dy="4">x</tspan>', '<tspan font-style="italic">s</tspan><tspan font-size="10" dy="4">y</tspan>'],
    ['ŷ,r', 'ŷ', '<tspan font-style="italic">r</tspan>'],
    ['L.R.', '<tspan font-style="italic">B</tspan>', '<tspan font-style="italic">A</tspan>'],
    ['RCL Σ+', 'Σ<tspan font-style="italic">x</tspan>', 'Σ<tspan font-style="italic">y</tspan>'],
    ['%', '<tspan font-size="12">x·y</tspan>', '<tspan font-style="italic">y</tspan>'],
    ['Δ%', '<tspan font-size="12">(x−y)/y ×100</tspan>', '<tspan font-style="italic">y</tspan>'],
  ];
  let s = box(176, 222, 462, 344); // outer frame with diagrams
  s += box(X0, Y0, cx[3] - X0, RH * (rows.length + 1));
  for (let i = 1; i <= rows.length; i++) {
    s += `<line x1="${X0}" y1="${Y0 + i * RH}" x2="${cx[3]}" y2="${Y0 + i * RH}" stroke="${C}" stroke-width="1.5"/>`;
  }
  for (const x of [cx[1], cx[2]]) s += `<line x1="${x}" y1="${Y0}" x2="${x}" y2="${Y0 + RH * (rows.length + 1)}" stroke="${C}" stroke-width="1.5"/>`;
  s += text((cx[1] + cx[2]) / 2, Y0 + 23, 'X', 17, 'text-anchor="middle" font-weight="700"');
  s += text((cx[2] + cx[3]) / 2, Y0 + 23, 'Y', 17, 'text-anchor="middle" font-weight="700"');
  rows.forEach(([k, a, b], i) => {
    const y = Y0 + (i + 1) * RH + 22;
    if (k === 'RCL Σ+') {
      s += keybox(192, y, 'RCL', 32) + keybox(228, y, 'Σ+', 28);
    } else {
      s += keybox(204, y, k, k.length > 3 ? 44 : 36);
    }
    s += text((cx[1] + cx[2]) / 2, y, a, 15, 'text-anchor="middle" font-weight="700"');
    s += text((cx[2] + cx[3]) / 2, y, b, 15, 'text-anchor="middle" font-weight="700"');
  });
  // braces + arrows to diagrams
  s += `<path d="M452 270 q10 0 10 16 q0 16 10 16 q-10 0 -10 16 q0 16 -10 16" fill="none" stroke="${C}" stroke-width="2"/>`;
  s += `<path d="M474 302 h16 m-6 -5 l6 5 l-6 5" fill="none" stroke="${C}" stroke-width="2"/>`;
  s += `<path d="M452 434 q10 0 10 8 q0 8 10 8 q-10 0 -10 8 q0 8 -10 8" fill="none" stroke="${C}" stroke-width="2"/>`;
  s += `<path d="M474 450 h16 m-6 -5 l6 5 l-6 5" fill="none" stroke="${C}" stroke-width="2"/>`;
  // polar diagram
  s += `<g stroke="${C}" stroke-width="2" fill="none">
    <line x1="500" y1="370" x2="625" y2="370"/><line x1="500" y1="370" x2="500" y2="250"/>
    <line x1="500" y1="370" x2="615" y2="268"/>
    <line x1="500" y1="268" x2="615" y2="268" stroke-dasharray="6 4"/>
    <line x1="615" y1="268" x2="615" y2="370" stroke-dasharray="6 4"/>
    <path d="M540 370 a40 40 0 0 0 -10 -26"/>
  </g>`;
  s += text(556, 262, 'x', 14, 'font-style="italic" font-weight="700"');
  s += text(548, 312, 'r', 14, 'font-style="italic" font-weight="700"');
  s += text(548, 362, 'θ', 14, 'font-style="italic" font-weight="700"');
  s += text(621, 324, 'y', 14, 'font-style="italic" font-weight="700"');
  // regression diagram
  s += `<g stroke="${C}" stroke-width="2" fill="none">
    <line x1="500" y1="548" x2="630" y2="548"/><line x1="500" y1="548" x2="500" y2="410"/>
    <line x1="500" y1="540" x2="620" y2="430"/>
    <line x1="540" y1="503" x2="600" y2="503" stroke-dasharray="6 4"/>
    <line x1="600" y1="503" x2="600" y2="448" stroke-dasharray="6 4"/>
  </g>
  <g fill="${C}"><circle cx="508" cy="533" r="4"/><circle cx="540" cy="503" r="4"/><circle cx="600" cy="448" r="4"/></g>`;
  s += text(522, 448, '<tspan font-style="italic">A</tspan> = <tspan font-style="italic">y</tspan>/<tspan font-style="italic">x</tspan>', 15, 'font-weight="700"');
  s += text(566, 520, 'x', 13, 'font-style="italic" font-weight="700"');
  s += text(606, 482, 'y', 13, 'font-style="italic" font-weight="700"');
  s += text(508, 562, 'B', 13, 'font-style="italic" font-weight="700"');
  return s;
}

function loopBox() {
  let s = box(652, 92, 296, 270);
  s += text(800, 118, 'R<tspan font-size="11" dy="4">I</tspan><tspan dy="-4"> = nnnnn.xxxyy</tspan>', 15, 'text-anchor="middle" font-weight="700"');
  const heads = [['nnnnn + yy', '≤ xxx'], ['nnnnn ± yy', '> xxx'], ['nnnnn − yy', '≤ xxx']];
  heads.forEach(([a, b], i) => {
    const x = 664 + i * 95;
    s += box(x, 132, 86, 42);
    s += text(x + 43, 149, a, 12.5, 'text-anchor="middle" font-weight="700"');
    s += text(x + 43, 167, b, 12.5, 'text-anchor="middle" font-weight="700"');
  });
  // program-line stacks with ISG / DSE and skip arrows
  const stack = (x, label) => {
    let t = '';
    for (let r = 0; r < 4; r++) t += box(x, 214 + r * 30, 50, 30);
    t += keybox(x + 8, 252, label, 34);
    return t;
  };
  s += stack(712, 'ISG') + stack(866, 'DSE');
  const arrow = (x, y1, y2) => `<path d="M${x} ${y1} V${y2} m-5 -8 l5 8 l5 -8" fill="none" stroke="${C}" stroke-width="2"/>`;
  const skip = (x) => `<path d="M${x} 174 V246 q-14 4 -14 12 q0 8 14 12 V350 m-5 -8 l5 8 l5 -8" fill="none" stroke="${C}" stroke-width="2" stroke-dasharray="7 4"/>`;
  s += arrow(686, 174, 352);
  s += skip(796);
  s += arrow(816, 174, 352);
  s += skip(934);
  return s;
}

function errorTable() {
  const rows = [
    ['0', '<tspan font-style="italic">y</tspan> ÷ 0, LN 0, …'],
    ['1', '(R<tspan font-size="10" dy="3">n</tspan><tspan dy="-3">) &gt; 9.999999999 × 10</tspan><tspan font-size="9" dy="-7">99</tspan>'],
    ['2', 'Σ Error'],
    ['3', 'R &gt; MEM'],
    ['4', 'LBL?, GTO &gt; MEM, PRGM &gt; 203'],
    ['5', '&gt; 4 [RTN]'],
    ['6', 'SF &gt; 1, CF &gt; 1, F? &gt; 1'],
  ];
  const X0 = 652; const Y0 = 374; const RH = 26;
  let s = box(X0, Y0, 296, RH * 8);
  s += `<line x1="${X0 + 56}" y1="${Y0}" x2="${X0 + 56}" y2="${Y0 + RH * 8}" stroke="${C}" stroke-width="1.5"/>`;
  for (let i = 1; i < 8; i++) s += `<line x1="${X0}" y1="${Y0 + i * RH}" x2="${X0 + 296}" y2="${Y0 + i * RH}" stroke="${C}" stroke-width="1.5"/>`;
  s += text(X0 + 28, Y0 + 19, 'Error', 13, 'text-anchor="middle" font-weight="700"');
  rows.forEach(([n, d], i) => {
    const y = Y0 + (i + 1) * RH + 19;
    s += text(X0 + 28, y, n, 15, 'text-anchor="middle" font-weight="700"');
    if (d.includes('[RTN]')) {
      s += text(X0 + 66, y, '&gt; 4', 14, 'font-weight="700"') + keybox(X0 + 104, y, 'RTN', 36);
    } else {
      s += text(X0 + 66, y, d, 13.5, 'font-weight="700"');
    }
  });
  return s;
}

export const BACK_SVG = `
<svg viewBox="0 0 1000 640" xmlns="http://www.w3.org/2000/svg" aria-label="Back of calculator">
  <defs>
    <linearGradient id="foot" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3a3a3a"/><stop offset="1" stop-color="#151515"/>
    </linearGradient>
    <linearGradient id="door" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3b3b3b"/><stop offset="1" stop-color="#262626"/>
    </linearGradient>
  </defs>
  <!-- battery door -->
  <rect x="140" y="0" width="150" height="118" rx="4" fill="url(#door)" stroke="#111" stroke-width="2"/>
  <g stroke="#111" stroke-width="3">
    ${Array.from({ length: 8 }, (_, i) => `<line x1="160" y1="${34 + i * 8}" x2="270" y2="${34 + i * 8}"/>`).join('')}
  </g>
  <!-- rubber feet -->
  <rect x="24" y="66" width="104" height="58" rx="8" fill="url(#foot)" stroke="#0a0a0a" stroke-width="2"/>
  <rect x="872" y="52" width="104" height="58" rx="8" fill="url(#foot)" stroke="#0a0a0a" stroke-width="2"/>
  <rect x="24" y="590" width="104" height="44" rx="8" fill="url(#foot)" stroke="#0a0a0a" stroke-width="2"/>
  <rect x="874" y="590" width="104" height="44" rx="8" fill="url(#foot)" stroke="#0a0a0a" stroke-width="2"/>
  <!-- label -->
  <path d="M38 130 H134 V124 H300 V76 H862 V118 H966 V132 H994 V584 H862 V612 H134 V584 H38 Z" fill="#0b0b0b" stroke="#2b2b2b" stroke-width="2"/>
  <g transform="translate(0 -18)">${batteries()}</g>
  ${conversions()}
  ${loopBox()}
  ${sigmaBox()}
  ${functionTable()}
  ${errorTable()}
  <text transform="translate(986 170) rotate(90)" ${F} font-size="11" fill="${C}" font-weight="700">
    <tspan x="0" dy="0">"Complies with the limits for a Class B</tspan>
    <tspan x="0" dy="13">computing device pursuant to Subpart</tspan>
    <tspan x="0" dy="13">J of Part 15 of FCC Rules."</tspan>
  </text>
  <text x="500" y="632" ${F} font-size="12" fill="#4a4a4a" text-anchor="middle" letter-spacing="4">USA</text>
</svg>`;
