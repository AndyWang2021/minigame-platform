// 依「一般玩家」難度重新調整步數與分數門檻（不改盤面）：node tools/ease-levels.js [起始關] [結束關] [--measure]
// 一般玩家模擬：有一部分步數不是最佳解（隨機挑一步可以消的），比 gen-levels.js 的電腦玩家弱，比較接近真人
const fs = require('fs'), path = require('path');
const Match3 = require('../js/games/match3/engine.js');
const levels = require('../js/games/match3/levels.js');
const { goalValue } = require('./gen-levels.js');

const CASUAL = .45;   // 每一步有 45% 機率不挑最佳解
const quant = (arr, q) => { const a = [...arr].sort((x, y) => x - y); if (!a.length) return 0; return a[Math.min(a.length - 1, Math.max(0, Math.floor(q * (a.length - 1))))]; };
const round500 = n => Math.max(500, Math.round(n / 500) * 500);

function casualGame(level, seed, moveCap) {
  const e = new Match3({ ...level, moves: moveCap }, seed);
  const r = Match3.rng(seed * 131 + 17);
  let needed = null;
  while (!e.over) {
    const moves = e.allMoves(); if (!moves.length) break;
    let pick;
    if (r() < CASUAL) pick = moves[Math.floor(r() * moves.length)];
    else {
      let bestV = -Infinity;
      for (const [a, b] of moves) { const s = e.clone((r() * 2 ** 32) >>> 0); s.playMove(a, b); const v = goalValue(s) + r() * 2; if (v > bestV) { bestV = v; pick = [a, b]; } }
    }
    e.playMove(pick[0], pick[1]);
    if (e.won && needed == null) needed = e.movesUsed;
  }
  return { won: e.won, needed, score: e.score };
}
// 目標過關率：前 10 關 95%，之後慢慢降到 75%，每 10 關的難關再低一點
function target(n) { if (n <= 10) return .95; let t = .92 - .17 * (n - 10) / 90; if (n % 10 === 0) t -= .07; return t; }
const RUNS = 20;
function winRate(L) { let w = 0; for (let s = 0; s < RUNS; s++) if (casualGame(L, L.id * 7000 + s + (+process.env.SEED_OFF || 0), L.moves).won) w++; return w / RUNS; }

const args = process.argv.slice(2), measure = args.includes('--measure'), nums = args.filter(a => !a.startsWith('--')).map(Number);
const from = nums[0] || 1, to = nums[1] || 100;
const out = levels.map(l => ({ ...l }));
for (let n = from; n <= to; n++) {
  const L = out[n - 1], t0 = Date.now(), before = { moves: L.moves, stars: L.stars.slice() };
  if (measure) { console.log(`L${n} ${L.goal.type} moves ${L.moves} casual win ${Math.round(winRate(L) * 100)}% ${Date.now() - t0}ms`); continue; }
  const q = target(n);
  if (L.goal.type === 'score') {
    const sc = []; for (let s = 0; s < RUNS; s++) sc.push(casualGame(L, n * 3000 + s, L.moves).score);
    const s1 = Math.min(L.stars[0], round500(quant(sc, 1 - q)));
    L.stars = [s1, Math.max(s1 + 500, Math.min(L.stars[1], round500(quant(sc, .6)))), 0];
    L.stars[2] = Math.max(L.stars[1] + 1000, Math.min(before.stars[2], round500(quant(sc, .92))));
  } else {
    const need = []; let fail = 0;
    for (let s = 0; s < RUNS; s++) { const g = casualGame(L, n * 3000 + s, 150); if (g.won) need.push(g.needed); else fail++; }
    const ok = need.concat(Array(fail).fill(150));
    L.moves = Math.max(L.moves, Math.min(60, Math.ceil(quant(ok, q))));
    // 分數星星照比例放寬（步數變多，分數自然變高，這裡只降不升）
    const sc = []; for (let s = 0; s < 10; s++) { const g = casualGame(L, n * 9000 + s, L.moves); if (g.won) sc.push(g.score); }
    if (sc.length) { const m = quant(sc, .5); L.stars = [Math.min(L.stars[0], round500(m * .3)), Math.min(L.stars[1], round500(m)), Math.min(L.stars[2], round500(Math.max(m * 1.4, quant(sc, .9))))];
      if (L.stars[1] <= L.stars[0]) L.stars[1] = L.stars[0] + 500; if (L.stars[2] <= L.stars[1]) L.stars[2] = L.stars[1] + 1000; }
  }
  let wr = winRate(L);
  for (let k = 0; k < 8 && wr < q - .06; k++) {          // 驗證沒達標就再放寬一點
    if (L.goal.type === 'score') { if (L.stars[0] <= 1000) break; L.stars[0] -= 500; }
    else { if (L.moves >= 60) break; L.moves += 2; }
    wr = winRate(L);
  }
  console.log(`L${n} ${L.goal.type.padEnd(11)} moves ${before.moves}→${L.moves} stars ${before.stars.join('/')}→${L.stars.join('/')} casual win ${Math.round(wr * 100)}% (target ${Math.round(q * 100)}%) ${Date.now() - t0}ms`);
  fs.writeFileSync(path.join(__dirname, 'levels-out', `eased-${String(n).padStart(3, '0')}.json`), JSON.stringify({ ...L, casualWin: wr }));
}
