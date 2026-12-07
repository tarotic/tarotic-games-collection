// Home screen: draws the stack of game boxes and the lid panel.
//
// GAMES is the one list of game boxes. Its order is the stack from top to
// bottom: decks of cards on top, puzzle books in the middle, board-game boxes at
// the bottom. To add a game, add one entry here.
//
// Each entry:
//   name   – shown on the spine and the lid
//   href   – the game's page
//   shape  – 'deck', 'book' or 'board'
//   color  – spine and lid colour; ink – text colour on it
//   width  – spine width, as a percentage of the stack
//   nudge  – how far the box sits out of line, as a percentage of the stack
//   blurb  – one-line description shown under the lid
//   art    – function returning the lid art as SVG (viewBox 0 0 160 160)
//   image  – optional path to an image file; when set it replaces art

(function () {
  'use strict';

  // ---------- drawing helpers ----------

  const PIPS = {
    1: [[0.5, 0.5]],
    2: [[0.27, 0.27], [0.73, 0.73]],
    3: [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
    4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
    5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
    6: [[0.27, 0.25], [0.73, 0.25], [0.27, 0.5], [0.73, 0.5], [0.27, 0.75], [0.73, 0.75]],
  };

  function die(x, y, s, n, rot) {
    const pips = PIPS[n]
      .map(([px, py]) => `<circle cx="${(px - 0.5) * s}" cy="${(py - 0.5) * s}" r="${s * 0.09}" fill="#222"/>`)
      .join('');
    return `<g transform="translate(${x} ${y}) rotate(${rot})">` +
      `<rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" rx="${s * 0.18}" fill="#fbfaf6" stroke="rgba(0,0,0,.4)" stroke-width="1"/>` +
      pips + '</g>';
  }

  function card(x, y, rot, label, suit, color, opts) {
    const o = Object.assign({ w: 44, h: 62, fill: '#fbfaf6', stroke: 'rgba(0,0,0,.35)' }, opts);
    const cx = x + o.w / 2;
    const cy = y + o.h / 2;
    return `<g transform="rotate(${rot} ${o.px == null ? cx : o.px} ${o.py == null ? cy : o.py})">` +
      `<rect x="${x}" y="${y}" width="${o.w}" height="${o.h}" rx="4" fill="${o.fill}" stroke="${o.stroke}"/>` +
      (label ? `<text x="${x + 4}" y="${y + 13}" font-size="11" font-weight="700" fill="${color}">${label}</text>` : '') +
      (suit ? `<text x="${cx}" y="${cy + 8}" font-size="22" text-anchor="middle" fill="${color}">${suit}</text>` : '') +
      '</g>';
  }

  function svg(body) {
    return `<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg" font-family="system-ui, 'Segoe UI', sans-serif" aria-hidden="true">${body}</svg>`;
  }

  // ---------- lid art ----------

  function golfArt() {
    const club = '#1d5c2a';
    return svg(
      card(14, 92, -14, '', '♣', club, { w: 58, h: 40, fill: '#5cbf63', stroke: '#e9f7ea' }) +
      card(52, 100, 4, '', '♣', club, { w: 58, h: 40, fill: '#4caf55', stroke: '#e9f7ea' }) +
      card(90, 90, 16, '', '♣', club, { w: 58, h: 40, fill: '#3f9b4a', stroke: '#e9f7ea' }) +
      '<ellipse cx="84" cy="118" rx="7" ry="3" fill="#111"/>' +
      '<line x1="84" y1="118" x2="84" y2="28" stroke="#f4f4f4" stroke-width="2.5"/>' +
      '<path d="M84 28 L122 38 L84 50 Z" fill="#e03a2f"/>' +
      '<circle cx="56" cy="124" r="4.5" fill="#fff" stroke="rgba(0,0,0,.3)"/>'
    );
  }

  function spiderArt() {
    const cx = 72, cy = 66, spokes = 8;
    let web = '';
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      web += `<line x1="${cx}" y1="${cy}" x2="${cx + Math.cos(a) * 62}" y2="${cy + Math.sin(a) * 62}"/>`;
    }
    [14, 27, 40, 53].forEach((r) => {
      const pts = [];
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
      }
      web += `<polygon points="${pts.join(' ')}"/>`;
    });
    let legs = '';
    [-1, 1].forEach((side) => {
      [-6, -2, 2, 6].forEach((dy, i) => {
        const x0 = 122, y0 = 122 + dy;
        const x1 = x0 + side * (12 + i), y1 = y0 - 8 + i * 4;
        const x2 = x0 + side * (20 + i * 2), y2 = y0 + 4 + i * 3;
        legs += `<path d="M${x0} ${y0} L${x1} ${y1} L${x2} ${y2}"/>`;
      });
    });
    return svg(
      `<g fill="none" stroke="rgba(230,236,255,.75)" stroke-width="1.2">${web}</g>` +
      '<line x1="122" y1="0" x2="122" y2="112" stroke="rgba(230,236,255,.85)" stroke-width="1"/>' +
      `<g fill="none" stroke="#c7d2f2" stroke-width="1.6" stroke-linejoin="round">${legs}</g>` +
      '<circle cx="122" cy="113" r="5.5" fill="#0b0b14" stroke="#c7d2f2" stroke-width="1.2"/>' +
      '<ellipse cx="122" cy="126" rx="8" ry="10" fill="#0b0b14" stroke="#c7d2f2" stroke-width="1.2"/>' +
      '<path d="M119 124 L125 124 L122 130 Z" fill="#e03a2f"/>'
    );
  }

  function klondikeArt() {
    const red = '#c8202b', black = '#1b1b1b';
    const fan = [[-27, 'K', '♠', black], [-9, 'Q', '♥', red], [9, 'J', '♣', black], [27, 'A', '♦', red]];
    return svg(
      fan.map(([rot, l, s, c]) => card(56, 34, rot, l, s, c, { w: 48, h: 68, px: 80, py: 128 })).join('') +
      '<path d="M108 132 L118 120 L134 118 L146 128 L142 142 L124 148 L110 144 Z" fill="#e2b13c" stroke="#8a6512" stroke-width="1.5"/>' +
      '<path d="M118 126 L128 123 L132 130" fill="none" stroke="#fff3c4" stroke-width="2" stroke-linecap="round"/>'
    );
  }

  function cryptogramArt() {
    const cipher = ['Q', 'F', 'X', ' ', 'J', 'X', 'U'];
    const guess = ['T', '', 'E', ' ', '', 'E', ''];
    let row = '';
    cipher.forEach((c, i) => {
      if (c === ' ') return;
      const x = 18 + i * 19;
      row += `<line x1="${x - 7}" y1="58" x2="${x + 7}" y2="58" stroke="#5a4320" stroke-width="1.5"/>`;
      if (guess[i]) row += `<text x="${x}" y="54" font-size="16" text-anchor="middle" fill="#b3262a" font-weight="700">${guess[i]}</text>`;
      row += `<text x="${x}" y="78" font-size="16" text-anchor="middle" fill="#3a2a14" font-family="Consolas, monospace">${c}</text>`;
    });
    const second = 'MBWZ RL'.split('').map((c, i) =>
      c === ' ' ? '' : `<line x1="${11 + i * 19}" y1="108" x2="${25 + i * 19}" y2="108" stroke="#5a4320" stroke-width="1.5"/>` +
        `<text x="${18 + i * 19}" y="128" font-size="16" text-anchor="middle" fill="#3a2a14" font-family="Consolas, monospace">${c}</text>`
    ).join('');
    return svg(
      row + second +
      '<g transform="rotate(-30 132 132)" fill="none" stroke="#9a7416" stroke-width="4" stroke-linecap="round">' +
      '<circle cx="132" cy="118" r="9"/>' +
      '<line x1="132" y1="127" x2="132" y2="152"/>' +
      '<line x1="132" y1="146" x2="139" y2="146"/><line x1="132" y1="139" x2="138" y2="139"/></g>'
    );
  }

  function sudokuArt() {
    const s = 44, o = 14;
    const given = { '0,0': 5, '2,0': 3, '1,1': 7, '0,2': 8, '2,2': 1, '2,1': 6 };
    let cells = `<rect x="${o}" y="${o}" width="${s * 3}" height="${s * 3}" fill="#fffdf5"/>`;
    for (let i = 1; i < 3; i++) {
      cells += `<line x1="${o + i * s}" y1="${o}" x2="${o + i * s}" y2="${o + 3 * s}" stroke="#8b8574"/>`;
      cells += `<line x1="${o}" y1="${o + i * s}" x2="${o + 3 * s}" y2="${o + i * s}" stroke="#8b8574"/>`;
    }
    Object.keys(given).forEach((k) => {
      const [c, r] = k.split(',').map(Number);
      cells += `<text x="${o + c * s + s / 2}" y="${o + r * s + s / 2 + 9}" font-size="26" text-anchor="middle" fill="#2b2a26">${given[k]}</text>`;
    });
    cells += `<text x="${o + s + 8}" y="${o + 14}" font-size="10" fill="#7d8aa6">2 4</text>`;
    cells += `<text x="${o + 3}" y="${o + s + 14}" font-size="10" fill="#7d8aa6">9</text>`;
    cells += `<rect x="${o}" y="${o}" width="${s * 3}" height="${s * 3}" fill="none" stroke="#2b2a26" stroke-width="3"/>`;
    return svg(cells);
  }

  function minesweeperArt() {
    const rows = ['HHH1..', 'HF21..', 'H21...', 'H1..11', 'H1..1H', 'H21.1M'];
    const numColor = { 1: '#1f4fd1', 2: '#1f7a32', 3: '#c8202b' };
    const s = 24, o = 8;
    let out = '';
    rows.forEach((row, r) => {
      row.split('').forEach((ch, c) => {
        const x = o + c * s, y = o + r * s;
        if (ch === 'H' || ch === 'F') {
          out += `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="#b9bfc6"/>` +
            `<path d="M${x} ${y + s} V${y} H${x + s}" fill="none" stroke="#eef1f4" stroke-width="2.5"/>` +
            `<path d="M${x + s} ${y} V${y + s} H${x}" fill="none" stroke="#6b737c" stroke-width="2.5"/>`;
          if (ch === 'F') {
            out += `<line x1="${x + 12}" y1="${y + 5}" x2="${x + 12}" y2="${y + 19}" stroke="#222" stroke-width="1.6"/>` +
              `<path d="M${x + 12} ${y + 5} L${x + 4} ${y + 9} L${x + 12} ${y + 13} Z" fill="#e03a2f"/>` +
              `<rect x="${x + 7}" y="${y + 18}" width="10" height="2.5" fill="#222"/>`;
          }
        } else {
          out += `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${ch === 'M' ? '#e04a3f' : '#d5d9de'}" stroke="#a3aab2" stroke-width=".8"/>`;
          if (numColor[ch]) {
            out += `<text x="${x + s / 2}" y="${y + 18}" font-size="15" font-weight="800" text-anchor="middle" fill="${numColor[ch]}">${ch}</text>`;
          }
          if (ch === 'M') {
            const mx = x + s / 2, my = y + s / 2;
            out += `<g stroke="#111" stroke-width="2"><line x1="${mx - 8}" y1="${my}" x2="${mx + 8}" y2="${my}"/>` +
              `<line x1="${mx}" y1="${my - 8}" x2="${mx}" y2="${my + 8}"/>` +
              `<line x1="${mx - 6}" y1="${my - 6}" x2="${mx + 6}" y2="${my + 6}"/>` +
              `<line x1="${mx - 6}" y1="${my + 6}" x2="${mx + 6}" y2="${my - 6}"/></g>` +
              `<circle cx="${mx}" cy="${my}" r="5.5" fill="#111"/><circle cx="${mx - 2}" cy="${my - 2}" r="1.6" fill="#fff"/>`;
          }
        }
      });
    });
    return svg(out);
  }

  function yahtzeeArt() {
    return svg(
      '<g stroke="rgba(255,255,255,.55)" stroke-width="2" stroke-linecap="round">' +
      '<line x1="10" y1="44" x2="28" y2="40"/><line x1="12" y1="56" x2="26" y2="54"/>' +
      '<line x1="110" y1="20" x2="124" y2="14"/></g>' +
      die(40, 62, 32, 6, -18) +
      die(80, 44, 32, 6, 14) +
      die(122, 66, 32, 6, -6) +
      die(58, 110, 32, 6, 24) +
      die(104, 116, 32, 6, -28)
    );
  }

  function farkleArt() {
    return svg(
      '<g transform="rotate(-32 52 66)">' +
      '<path d="M26 22 L78 22 L71 104 L33 104 Z" fill="#6b3f1f" stroke="#3b2210" stroke-width="2"/>' +
      '<path d="M29 46 L75 46 M31 80 L73 80" stroke="#8c5a2e" stroke-width="3"/>' +
      '<ellipse cx="52" cy="22" rx="26" ry="7" fill="#2b170a" stroke="#3b2210" stroke-width="2"/></g>' +
      die(96, 72, 22, 5, 15) +
      die(124, 94, 22, 1, -12) +
      die(92, 104, 22, 3, 30) +
      die(140, 128, 22, 6, 8) +
      die(110, 134, 22, 2, -25) +
      die(76, 136, 22, 4, 12)
    );
  }

  function boggleArt() {
    const letters = 'TRAPESONLIWDGUHK';
    let cubes = '<rect x="8" y="8" width="144" height="144" rx="14" fill="#0b4d4a" stroke="#06302e" stroke-width="2"/>';
    for (let i = 0; i < 16; i++) {
      const x = 16 + (i % 4) * 33, y = 16 + Math.floor(i / 4) * 33;
      cubes += `<rect x="${x}" y="${y}" width="29" height="29" rx="6" fill="#f4efe2" stroke="#b9b09a"/>` +
        `<text x="${x + 14.5}" y="${y + 21}" font-size="17" font-weight="800" text-anchor="middle" fill="#1d2b2a">${letters[i]}</text>`;
    }
    return svg(cubes);
  }

  function battleshipArt() {
    let grid = '<rect width="160" height="160" fill="#173556"/>';
    for (let i = 0; i <= 160; i += 20) {
      grid += `<line x1="${i}" y1="0" x2="${i}" y2="160" stroke="rgba(255,255,255,.16)"/>` +
        `<line x1="0" y1="${i}" x2="160" y2="${i}" stroke="rgba(255,255,255,.16)"/>`;
    }
    return svg(
      grid +
      '<path d="M16 98 L146 98 L132 118 L30 118 Z" fill="#9aa5ae" stroke="#4a5560" stroke-width="1.5"/>' +
      '<rect x="58" y="82" width="44" height="16" fill="#8a949d" stroke="#4a5560"/>' +
      '<rect x="74" y="68" width="12" height="14" fill="#8a949d" stroke="#4a5560"/>' +
      '<line x1="102" y1="88" x2="126" y2="82" stroke="#4a5560" stroke-width="3"/>' +
      '<line x1="40" y1="92" x2="22" y2="88" stroke="#4a5560" stroke-width="3"/>' +
      '<circle cx="48" cy="108" r="6" fill="#e03a2f" stroke="#7a1410" stroke-width="1.5"/>' +
      '<circle cx="30" cy="30" r="5" fill="#f2f2f2"/><circle cx="110" cy="30" r="5" fill="#f2f2f2"/>' +
      '<circle cx="130" cy="50" r="5" fill="#f2f2f2"/><circle cx="70" cy="50" r="5" fill="#f2f2f2"/>'
    );
  }

  function shadowsArt() {
    // A candlelit card and its shadow twin rising behind it, with a small ghost.
    return svg(
      '<rect width="160" height="160" fill="#1b1430"/>' +
      '<circle cx="80" cy="150" r="90" fill="#3a2a66" opacity=".55"/>' +
      card(66, 40, 12, '7', '♠', '#b9a8ff', { w: 48, h: 68, fill: '#2a1f48', stroke: '#e0567a' }) +
      card(40, 48, -6, '7', '♠', '#221c2e', { w: 48, h: 68, fill: '#f6f1e4', stroke: 'rgba(0,0,0,.4)' }) +
      '<rect x="116" y="96" width="12" height="34" rx="2" fill="#f3ead2"/>' +
      '<line x1="122" y1="96" x2="122" y2="91" stroke="#222" stroke-width="1.5"/>' +
      '<ellipse cx="122" cy="84" rx="4.5" ry="8" fill="#f2c25a"/>' +
      '<circle cx="122" cy="84" r="14" fill="#f2c25a" opacity=".18"/>' +
      '<path d="M20 40 q0 -16 14 -16 q14 0 14 16 v18 l-4.6 -4 l-4.6 4 l-4.6 -4 l-4.6 4 l-4.6 -4 l-5 4 z" fill="#e9e2ff" opacity=".9"/>' +
      '<circle cx="29" cy="37" r="2" fill="#1b1430"/><circle cx="39" cy="37" r="2" fill="#1b1430"/>'
    );
  }

  // ---------- the stack, top to bottom ----------

  const GAMES = [
    { name: "Don't Draw Shadows", href: 'games/shadows/index.html', shape: 'deck', color: '#2a1f48', ink: '#f3ecff', width: 61, nudge: 2,
      blurb: 'Push your luck against the Ghost: draw cards, but never the same rank twice. First to 30.', art: shadowsArt },
    { name: 'Golf (solo)', href: 'games/golf/index.html', shape: 'deck', color: '#2f7a3c', ink: '#fff', width: 62, nudge: 4,
      blurb: 'Six-card grid, nine rounds. Matching pairs score zero. Lowest total wins.', art: golfArt },
    { name: 'Spider Solitaire', href: 'games/spider/index.html', shape: 'deck', color: '#1c2550', ink: '#fff', width: 63, nudge: 1,
      blurb: '1, 2 or 4 suits. Every deal is winnable.', art: spiderArt },
    { name: 'Klondike Solitaire', href: 'games/klondike/index.html', shape: 'deck', color: '#8e1b22', ink: '#fff', width: 64, nudge: 3,
      blurb: 'Draw 1 or 3. Unlimited redeals and undo.', art: klondikeArt },
    { name: 'Cryptogram', href: 'games/cryptogram/index.html', shape: 'book', color: '#d9c39a', ink: '#3a2a14', width: 65, nudge: 1,
      blurb: 'Crack a quote where every letter is disguised. Hints cost points.', art: cryptogramArt },
    { name: 'Sudoku', href: 'games/sudoku/index.html', shape: 'book', color: '#efe6cf', ink: '#2b2a26', width: 66, nudge: 3,
      blurb: 'Easy, medium or hard puzzles with a unique solution.', art: sudokuArt },
    { name: 'Minesweeper', href: 'games/minesweeper/index.html', shape: 'board', color: '#5a6672', ink: '#fff', width: 67, nudge: 2,
      blurb: 'Beginner, intermediate or expert boards. Flags, chords and a best time per difficulty.', art: minesweeperArt },
    { name: 'Yahtzee', href: 'games/yahtzee/index.html', shape: 'board', color: '#b3262a', ink: '#fff', width: 69, nudge: 0,
      blurb: 'Classic solo scoring with the standard rules and joker.', art: yahtzeeArt },
    { name: 'Farkle', href: 'games/farkle/index.html', shape: 'board', color: '#a0703f', ink: '#fff8ec', width: 68, nudge: 3,
      blurb: 'Hot-seat dice for 2 to 4 players. First to 10,000 wins.', art: farkleArt },
    { name: 'Boggle (solo)', href: 'games/boggle/index.html', shape: 'board', color: '#13807a', ink: '#fff', width: 70, nudge: 1,
      blurb: 'Find as many words as you can in three minutes.', art: boggleArt },
    { name: 'Battleship', href: 'games/battleship/index.html', shape: 'board', color: '#1f3a5f', ink: '#fff', width: 71, nudge: 0,
      blurb: "Sink the computer's fleet before it sinks yours. Easy, medium or hard.", art: battleshipArt },
  ];

  // ---------- rendering ----------

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function paint(e, g) {
    e.style.setProperty('--c', g.color);
    e.style.setProperty('--ink', g.ink);
  }

  const stack = document.getElementById('stack');
  const panel = document.getElementById('lid-panel');

  function showLid(g) {
    panel.replaceChildren();
    const lid = el('a', `lid lid--${g.shape}`);
    lid.href = g.href;
    lid.tabIndex = -1; // the spine is the keyboard stop; this is a second, mouse-only way in
    paint(lid, g);
    lid.appendChild(el('span', 'lid-name', g.name));
    const art = el('span', 'lid-art');
    if (g.image) {
      const img = el('img');
      img.src = g.image;
      img.alt = '';
      art.appendChild(img);
    } else {
      art.innerHTML = g.art();
    }
    lid.appendChild(art);
    const text = el('div', 'lid-text');
    text.appendChild(el('h2', 'lid-title', g.name));
    text.appendChild(el('p', 'lid-blurb', g.blurb));
    text.appendChild(el('p', 'lid-hint', 'Pick its box in the stack to play.'));
    panel.appendChild(lid);
    panel.appendChild(text);
  }

  GAMES.forEach((g) => {
    const li = el('li', 'stack-item');
    const box = el('a', `box box--${g.shape}`);
    box.href = g.href;
    paint(box, g);
    li.style.setProperty('--w', g.width + '%');
    li.style.setProperty('--nudge', g.nudge + '%');
    box.appendChild(el('span', 'spine-name', g.name));
    box.appendChild(el('span', 'sr-only', ' – ' + g.blurb));
    // Mouse only: on touch, a tap should open the game, not just show the lid.
    li.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') showLid(g); });
    box.addEventListener('focus', () => showLid(g));
    li.appendChild(box);
    stack.appendChild(li);
  });
})();
