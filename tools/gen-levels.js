// 產生並校正 100 關（Node 執行）：node tools/gen-levels.js [起始關] [結束關]
// 每一關：依難度曲線決定盤面形狀、目標、障礙 → 讓電腦玩家實際玩很多次 → 依結果決定步數與星星門檻
// 輸出：tools/levels-out/level-XXX.json，最後用 tools/build-levels.js 合併成 js/games/match3/levels.js
const fs = require('fs');
const path = require('path');
const Match3 = require('../js/games/match3/engine.js');

const OUT = path.join(__dirname, 'levels-out');
fs.mkdirSync(OUT, { recursive: true });

/* ---------- 盤面形狀（# 可玩、空白是洞） ---------- */
const SHAPES = {
  full: ['#########', '#########', '#########', '#########', '#########', '#########', '#########', '#########', '#########'],
  square8: ['########', '########', '########', '########', '########', '########', '########', '########'],
  wide: ['#########', '#########', '#########', '#########', '#########', '#########', '#########'],
  corners: ['  #####  ', ' ####### ', '#########', '#########', '#########', '#########', '#########', ' ####### ', '  #####  '],
  diamond: ['   ###   ', '  #####  ', ' ####### ', '#########', '#########', '#########', ' ####### ', '  #####  ', '   ###   '],
  hourglass: ['#########', ' ####### ', '  #####  ', '   ###   ', '   ###   ', '  #####  ', ' ####### ', '#########'],
  donut: ['#########', '#########', '#########', '###   ###', '###   ###', '###   ###', '#########', '#########', '#########'],
  pillars: ['#########', '#########', '## ### ##', '## ### ##', '## ### ##', '## ### ##', '#########', '#########', '#########'],
  cross: ['   ###   ', '   ###   ', '#########', '#########', '#########', '#########', '#########', '   ###   ', '   ###   '],
  twin: ['#### ####', '#### ####', '#### ####', '#### ####', '#########', '#########', '#########', '#########', '#########'],
  heart: [' ### ### ', '#########', '#########', '#########', '#########', ' ####### ', '  #####  ', '   ###   '],
  arrow: ['    #    ', '   ###   ', '  #####  ', ' ####### ', '#########', '#########', '#########', '#########', '#########'],
  zigzag: ['######   ', '######   ', '#########', '#########', '#########', '#########', '#########', '   ######', '   ######'],
  stairs: ['###      ', '######   ', '#########', '#########', '#########', '#########', '#########', '#########', '#########'],
  h: ['###   ###', '###   ###', '###   ###', '#########', '#########', '#########', '###   ###', '###   ###', '###   ###']
};

/* ---------- 工具 ---------- */
const quant = (arr, q) => { const a = [...arr].sort((x, y) => x - y); if (!a.length) return 0; return a[Math.min(a.length - 1, Math.max(0, Math.floor(q * (a.length - 1))))]; };
const round500 = n => Math.max(500, Math.round(n / 500) * 500);
const median = a => quant(a, .5);

/* ---------- 電腦玩家：每一步把所有可走的交換都試算一次，挑對目標最有利的 ---------- */
function goalValue(e) {
  const g = e.goal;
  let v = e.score / 400;
  if (g.type === 'jelly') v += (e.jellyTotal - e.jellyLeft()) * 12;
  if (g.type === 'ingredients') {
    v += e.ingCollected * 60;
    e.grid.forEach((cd, i) => { if (cd && cd.ing) v += Math.floor(i / e.C) * 4; });
  }
  if (g.type === 'order') for (const o of e.orders) v += Math.min(o.got, o.n) * (o.kind === 'color' ? 2 : 25);
  let frost = 0, lock = 0; for (let i = 0; i < e.frost.length; i++) { frost += e.frost[i]; lock += e.lock[i]; }
  v -= frost * 1.5 + lock * 1.5;
  e.grid.forEach(cd => { if (cd && (cd.sp === 'h' || cd.sp === 'v')) v += 3; else if (cd && cd.sp === 'w') v += 5; else if (cd && cd.sp === 'b') v += 8; });
  if (e.won) v += 10000;
  return v;
}
function botGame(level, seed, moveCap) {
  const e = new Match3({ ...level, moves: moveCap }, seed);
  const r = Match3.rng(seed * 31 + 7);
  let needed = null;
  while (!e.over) {
    const moves = e.allMoves();
    if (!moves.length) break;
    let best = null, bestV = -Infinity;
    for (const [a, b] of moves) {
      const sim = e.clone((r() * 2 ** 32) >>> 0);
      sim.playMove(a, b);
      const v = goalValue(sim) + r() * 2;
      if (v > bestV) { bestV = v; best = [a, b]; }
    }
    e.playMove(best[0], best[1]);
    if (e.won && needed == null) needed = e.movesUsed;
  }
  return { won: e.won, needed, score: e.score, used: e.movesUsed };
}

/* ---------- 關卡設計 ---------- */
function rngFor(n) { return Match3.rng(n * 7919 + 13); }
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

function goalTypeFor(n) {
  const intro = { 1: 'score', 2: 'jelly', 3: 'order', 4: 'score', 5: 'ingredients', 6: 'jelly', 7: 'order', 8: 'ingredients', 9: 'jelly', 10: 'order' };
  if (intro[n]) return intro[n];
  const cycle = ['jelly', 'order', 'ingredients', 'jelly', 'score', 'order', 'ingredients', 'jelly', 'order', 'jelly'];
  return cycle[(n - 11) % cycle.length];
}
function shapeFor(n, r) {
  if (n <= 3) return 'full';
  if (n <= 8) return pick(r, ['full', 'square8', 'corners', 'wide']);
  if (n <= 20) return pick(r, ['full', 'corners', 'diamond', 'square8', 'cross', 'arrow', 'wide']);
  return pick(r, Object.keys(SHAPES));
}

// 左右對稱地挑格子
function symCells(grid, r, count, ok) {
  const R = grid.length, C = grid[0].length, out = new Set();
  const cand = [];
  for (let y = 0; y < R; y++) for (let x = 0; x <= (C - 1) / 2; x++) if (ok(y, x) && ok(y, C - 1 - x)) cand.push([y, x]);
  let guard = 0;
  while (out.size < count && cand.length && guard++ < 500) {
    const [y, x] = cand.splice(Math.floor(r() * cand.length), 1)[0];
    out.add(y * C + x); out.add(y * C + (C - 1 - x));
  }
  return out;
}

function design(n, attempt = 0) {
  const r = rngFor(n * 101 + attempt);
  const d = Math.min(1, (n - 1) / 99) * Math.max(.4, 1 - attempt * .15);   // 重試時降低難度
  const type = goalTypeFor(n);
  const shapeName = shapeFor(n, r);
  const shape = SHAPES[shapeName];
  const R = shape.length, C = shape[0].length;
  const g = shape.map(row => row.split('').map(ch => ch === '#' ? '.' : ' '));
  const open = (y, x) => g[y] && g[y][x] === '.';

  let colors = n <= 30 ? 5 : (r() < .2 + .5 * d ? 6 : 5);
  if (attempt >= 4) colors = Math.max(5, colors - 1);

  // 糖霜
  if (n >= 9 && attempt < 3) {
    const cnt = Math.round(2 + d * 16 * r());
    const maxLayer = n >= 40 ? 3 : n >= 20 ? 2 : 1;
    const band = r() < .5;
    const cells = symCells(g, r, cnt, (y, x) => open(y, x) && y >= 2 && (!band || (y >= Math.floor(R / 2) - 1 && y <= Math.floor(R / 2) + 1)) && (type !== 'ingredients' || y < R - 1));
    for (const i of cells) { const y = Math.floor(i / C), x = i % C; const L = 1 + Math.floor(r() * maxLayer); g[y][x] = L === 1 ? 'f' : L === 2 ? 'F' : 'G'; }
  }
  // 鎖鏈
  if (n >= 15 && attempt < 3) {
    const cnt = Math.round(d * 10 * r());
    for (const i of symCells(g, r, cnt, open)) g[Math.floor(i / C)][i % C] = 'l';
  }
  const goal = { type };
  if (type === 'jelly') {
    const pattern = pick(r, n < 6 ? ['center', 'band'] : ['all', 'ring', 'center', 'band', 'bottom', 'checker', 'random']);
    const dbl = n >= 25 && r() < .3 + .5 * d;
    const isJ = (y, x) => {
      if (pattern === 'all') return true;
      if (pattern === 'ring') return y <= 1 || x <= 1 || y >= R - 2 || x >= C - 2;
      if (pattern === 'center') return Math.abs(y - (R - 1) / 2) <= 1.5 + 2 * d && Math.abs(x - (C - 1) / 2) <= 1.5 + 2 * d;
      if (pattern === 'band') return Math.abs(y - (R - 1) / 2) <= 1 + d * 2;
      if (pattern === 'bottom') return y >= R / 2 - d * 2;
      if (pattern === 'checker') return (x + y) % 2 === 0;
      return r() < .4 + .4 * d;
    };
    let count = 0;
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
      const ch = g[y][x];
      if (!isJ(y, Math.min(x, C - 1 - x)) && pattern !== 'random') continue;
      if (pattern === 'random' && x > (C - 1) / 2) continue;
      if (ch === '.') { g[y][x] = dbl && ((y * 7 + Math.min(x, C - 1 - x) * 13 + n) % 5) < 3 ? 'J' : 'j'; count++; }
      else if (ch === 'l') { g[y][x] = 'k'; count++; }
    }
    if (pattern === 'random') for (let y = 0; y < R; y++) for (let x = 0; x < C / 2; x++) { const m = C - 1 - x; if (m !== x && 'jJk'.includes(g[y][x]) && g[y][m] === '.') g[y][m] = g[y][x]; else if (m !== x && 'jJk'.includes(g[y][x]) && g[y][m] === 'l') g[y][m] = 'k'; }
    if (count < 4) for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) if (g[y][x] === '.') g[y][x] = 'j';
  } else if (type === 'ingredients') {
    goal.count = Math.min(5, 1 + Math.floor(n / 25) + (r() < .5 ? 1 : 0) - (n <= 8 ? 1 : 0)) || 1;
    if (n === 5) goal.count = 1;
    goal.maxOnBoard = goal.count >= 3 && r() < .5 ? 2 : 1;
  } else if (type === 'order') {
    const k = n <= 7 ? 1 : n <= 20 ? 2 : (r() < .5 ? 2 : 3);
    const orders = [];
    const usedColors = new Set();
    for (let j = 0; j < k; j++) {
      const special = n >= 7 && r() < .25 + .3 * d && j > 0 || (n === 7 && j === 0);
      if (special) {
        const kind = n < 20 ? 'striped' : pick(r, ['striped', 'striped', 'wrapped', 'bomb']);
        if (orders.some(o => o.kind === kind)) continue;
        orders.push({ kind, n: kind === 'bomb' ? 1 + Math.floor(d * 1.5) : kind === 'wrapped' ? 1 + Math.floor(d * 3) : 3 + Math.floor(d * 6) });
      } else {
        let c; do { c = Math.floor(r() * colors); } while (usedColors.has(c));
        usedColors.add(c);
        orders.push({ kind: 'color', color: c, n: Math.round((15 + d * 35 + r() * 10) / 5) * 5 });
      }
    }
    goal.orders = orders;
  }
  const layout = g.map(row => row.join(''));
  return { id: n, shape: shapeName, colors, goal, layout };
}

/* ---------- 校正 ---------- */
function difficultyQ(n) {
  // 步數 = 電腦玩家所需步數的第 q 百分位（q 越高越寬鬆）
  if (n <= 10) return .95;
  let q = .9 - .25 * (n - 10) / 90;     // 0.9 → 0.65
  if (n % 10 === 0) q -= .1;            // 每 10 關一個難關
  return q;
}
// 盤面檢查：隨機走 80 步，每一步之後都不能有空格、殘留連線，而且要有步可走
function validLayout(L) {
  for (let s = 0; s < 3; s++) {
    const e = new Match3({ ...L, moves: 80, stars: [1e12, 1e12, 1e12] }, 900 + s), r = Match3.rng(s + 1);
    for (let k = 0; k < 80 && !e.over; k++) {
      const mv = e.allMoves(); if (!mv.length) return false;
      const m = mv[Math.floor(r() * mv.length)]; e.playMove(m[0], m[1]);
      if (e.over) break;
      for (let i = 0; i < e.grid.length; i++) if (e.cellOpen(i) && !e.grid[i] && e.canReceive(i)) return false;   // 被糖霜包住的空格是正常的（打破糖霜後才會補）
      if (e.findGroups().length || !e.hasMove()) return false;
    }
  }
  return true;
}
function calibrate(n) {
  const RUNS = 12, NEED_RUNS = 16;
  for (let attempt = 0; attempt < 5; attempt++) {
    const L = design(n, attempt);
    if (!validLayout(L)) { console.log(`  L${n} try ${attempt}: layout ${L.shape} failed fill check`); continue; }
    const q = difficultyQ(n);
    if (L.goal.type === 'score') {
      L.moves = n <= 4 ? 15 : 18 + Math.floor(rngFor(n)() * 10);
      L.stars = [1e12, 1e12, 1e12];
      const scores = [];
      for (let s = 0; s < RUNS; s++) scores.push(botGame(L, n * 1000 + s, L.moves).score);
      const s1 = round500(quant(scores, 1 - q));
      L.stars = [s1, round500(Math.max(s1 * 1.35, quant(scores, .7))), round500(Math.max(s1 * 1.8, quant(scores, .95)))];
      if (L.stars[1] <= L.stars[0]) L.stars[1] = L.stars[0] + 500;
      if (L.stars[2] <= L.stars[1]) L.stars[2] = L.stars[1] + 1000;
      // 驗證
      let wins = 0; const fin = [];
      L.stars = L.stars.slice();
      for (let s = 0; s < RUNS; s++) { const g = botGame(L, n * 5000 + s, L.moves); if (g.won) wins++; fin.push(g.score); }
      return { ...L, check: { botWin: wins / RUNS, attempt } };
    }
    L.stars = [1, 1e12, 1e12];
    const need = []; let fails = 0;
    for (let s = 0; s < NEED_RUNS; s++) { const g = botGame(L, n * 1000 + s, 120); if (g.won) need.push(g.needed); else fails++; }
    if (fails > NEED_RUNS * .25 || !need.length) { console.log(`  L${n} try ${attempt}: too hard (bot failed ${fails}/${NEED_RUNS})`); continue; }            // 太難 → 降低難度重新設計
    let moves = Math.ceil(quant(need, q));
    if (moves > 45 && attempt < 4) { console.log(`  L${n} try ${attempt}: needs ${moves} moves, easing`); continue; }
    moves = Math.max(12, Math.min(50, moves));
    L.moves = moves;
    // 用正式步數再玩一次，決定星星分數
    let wins = 0; const sc = [];
    for (let s = 0; s < RUNS; s++) { const g = botGame(L, n * 5000 + s, moves); if (g.won) { wins++; sc.push(g.score); } }
    if (!sc.length) continue;
    const m = median(sc);
    L.stars = [round500(m * .3), round500(m), round500(Math.max(m * 1.4, quant(sc, .9)))];
    if (L.stars[1] <= L.stars[0]) L.stars[1] = L.stars[0] + 500;
    if (L.stars[2] <= L.stars[1]) L.stars[2] = L.stars[1] + 1000;
    return { ...L, check: { botWin: wins / RUNS, need: [Math.min(...need), median(need), Math.max(...need)], attempt } };
  }
  throw new Error('level ' + n + ' could not be calibrated');
}

if (require.main === module) {
  const from = +process.argv[2] || 1, to = +process.argv[3] || 100;
  for (let n = from; n <= to; n++) {
    const t = Date.now();
    const L = calibrate(n);
    fs.writeFileSync(path.join(OUT, `level-${String(n).padStart(3, '0')}.json`), JSON.stringify(L));
    console.log(`L${n} ${L.goal.type.padEnd(11)} ${L.shape.padEnd(9)} colors ${L.colors} moves ${L.moves} stars ${L.stars.join('/')} bot ${Math.round(L.check.botWin * 100)}% try ${L.check.attempt} ${Date.now() - t}ms`);
  }
}
module.exports = { design, calibrate, botGame, goalValue, SHAPES };
