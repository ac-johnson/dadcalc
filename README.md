# DadCalc 11C

A web-app emulator of the classic **HP-11C** RPN programmable scientific calculator,
made for a dad who has used one for decades. It installs on an Android phone as an
app, works offline, and looks like the real thing.

**Use it:** https://ac-johnson.github.io/dadcalc/

## Install on Android

1. Open the link above in Chrome.
2. Tap the ⋮ menu → **Add to Home screen** (or **Install app**).
3. Launch it from the home screen. It opens full-screen in landscape and works offline.

## Features

- Full RPN with a 4-level stack, LAST X, and the 11C's stack-lift rules.
- Every gold **f** and blue **g** function: trig and hyperbolics, logs, powers, x!/Γ,
  permutations and combinations, polar/rectangular, H.MS, %, Δ%, RND, RAN#, and more.
- Statistics (Σ+, Σ−, x̄, s, L.R., ŷ,r), 20 storage registers plus I, STO arithmetic and (i) indirect addressing.
- Keystroke programming: 203 lines with 11C keycodes, labels A–E and 0–9, GTO/GSB/RTN,
  the eight conditional tests, ISG/DSE, flags, PSE, R/S, SST/BST, USER mode and memory reallocation (MEM).
- FIX/SCI/ENG display, Error 0–6 messages, overflow display, PREFIX mantissa view.
- Continuous Memory: everything is saved on the phone between uses.
- **Flip button** (bottom-right) turns the calculator over to show the reference label on the back.

### Hidden extras

- **Secret slide rule:** press and hold the *hp* badge for about a second.
- **Engraved name:** press and hold the blank area right of the display to engrave a name.
  It is stored only on that device. You can also open the app once as `…/dadcalc/#name=Your%20Name`.
- **ON + −** (hold ON, tap −) resets Continuous Memory (`Pr Error`), as on the real calculator.
- **ON + ·** swaps the radix mark and digit separator.

On a computer you can also type: digits, `+ - * /`, `Enter`, `Backspace` (←), `f`, `g`, `s` (STO), `r` (RCL).

## Development

It's plain HTML/CSS/JavaScript with no build step.

```sh
python3 -m http.server 8000
# app:          http://localhost:8000/
# engine tests: http://localhost:8000/tests/
# UI tests:     http://localhost:8000/tests/ui.html
```

- `js/engine.js`: calculator core (stack, functions, programming, errors). It has no DOM code.
- `js/display.js`: LCD number and program-line formatting.
- `js/keymap.js`: key layout and labels.
- `js/lcd.js`: SVG seven-segment display.
- `js/back.js`: back label artwork.
- `js/sliderule.js`: the secret slide rule.
- `sw.js`: offline cache. **Bump `VERSION`** when you change files so installed copies update.

This is a fan-made tribute, not affiliated with or endorsed by HP. Artwork is redrawn in CSS/SVG and no ROM or original code is used.
