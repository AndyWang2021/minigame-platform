// 甜心消消樂 — 遊戲規則引擎（純邏輯，不含畫面；瀏覽器與 Node 都能用）
// 規則比照經典三消：
//   交換相鄰糖果，形成 3 個以上同色連線就消除；只有能消除的交換才成立
//   4 連 → 條紋糖果（橫掃整列或直掃整行）
//   L / T 形 → 包裝糖果（3×3 爆炸兩次）
//   5 連 → 彩虹糖（和任一糖果交換，消除該色全部）
//   特殊糖果互相交換有組合技（條紋+條紋、條紋+包裝、包裝+包裝、彩虹+任意）
//   消除連鎖（cascade）分數加倍；沒有可走步數時自動洗牌
//   關卡目標：分數、果凍、運送食材、收集訂單；障礙：糖霜（1~3 層）、鎖鏈
//   過關後剩餘步數變成條紋糖果並全部引爆（甜蜜狂歡）
(function (root) {
  'use strict';

  // 版面字元
  //   ' ' 不在棋盤上    '.' 一般格
  //   'j' 果凍 1 層      'J' 果凍 2 層
  //   'f' 糖霜 1 層      'F' 糖霜 2 層   'G' 糖霜 3 層
  //   'l' 鎖鏈糖果      'k' 鎖鏈 + 果凍
  const SCORE = { candy: 20, jelly: 100, frost: 40, lock: 40, ingredient: 1000, striped: 120, wrapped: 200, bomb: 300 };

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  class Match3 {
    constructor(level, seed) {
      this.level = level;
      this.rand = mulberry32(seed == null ? (Math.random() * 2 ** 32) >>> 0 : seed);
      const rows = level.layout;
      this.R = rows.length; this.C = Math.max(...rows.map(r => r.length));
      const N = this.R * this.C;
      this.play = new Uint8Array(N); this.jelly = new Uint8Array(N); this.frost = new Uint8Array(N);
      this.lock = new Uint8Array(N); this.exit = new Uint8Array(N); this.spawn = new Uint8Array(N);
      this.grid = new Array(N).fill(null);
      this.colors = level.colors || 5;
      this.nextId = 1;
      this.score = 0;
      this.movesLeft = level.moves;
      this.movesUsed = 0;
      this.over = false; this.won = false;
      this.extraMoves = 0; this.boostersUsed = 0;
      const g = level.goal || { type: 'score' };
      this.goal = g;
      this.ingTotal = g.type === 'ingredients' ? g.count : 0;
      this.ingSpawned = 0; this.ingCollected = 0; this.ingSinceSpawn = 0;
      this.orders = (g.orders || []).map(o => ({ ...o, got: 0 }));
      this.stats = { striped: 0, wrapped: 0, bomb: 0, colors: new Array(6).fill(0) };

      for (let r = 0; r < this.R; r++) for (let c = 0; c < this.C; c++) {
        const ch = rows[r][c] || ' ', i = r * this.C + c;
        if (ch === ' ') continue;
        this.play[i] = 1;
        if (ch === 'j') this.jelly[i] = 1;
        if (ch === 'J') this.jelly[i] = 2;
        if (ch === 'f') this.frost[i] = 1;
        if (ch === 'F') this.frost[i] = 2;
        if (ch === 'G') this.frost[i] = 3;
        if (ch === 'l') this.lock[i] = 1;
        if (ch === 'k') { this.lock[i] = 1; this.jelly[i] = 1; }
      }
      // 出生點：每一行最上面的格子；出口：每一行最下面的格子（運送食材用）
      for (let c = 0; c < this.C; c++) {
        let top = -1, bottom = -1;
        for (let r = 0; r < this.R; r++) if (this.play[r * this.C + c]) { if (top < 0) top = r; bottom = r; }
        if (top >= 0) this.spawn[top * this.C + c] = 1;
        if (bottom >= 0 && this.ingTotal) this.exit[bottom * this.C + c] = 1;
      }
      this.jellyTotal = this.jelly.reduce((a, b) => a + b, 0);
      this.fillInitial();
    }

    /* ---------- 基本工具 ---------- */
    idx(r, c) { return r * this.C + c; }
    rc(i) { return [Math.floor(i / this.C), i % this.C]; }
    inBoard(r, c) { return r >= 0 && c >= 0 && r < this.R && c < this.C; }
    cellOpen(i) { return this.play[i] && !this.frost[i]; }
    newCandy(color, sp = null) {
      return { id: this.nextId++, color: color == null ? Math.floor(this.rand() * this.colors) : color, sp, ing: 0 };
    }
    colorAt(i) { const c = this.grid[i]; return c && !c.ing && c.color >= 0 ? c.color : -1; }
    movable(i) { const c = this.grid[i]; return !!c && !this.lock[i] && this.play[i] && !this.frost[i]; }
    jellyLeft() { let n = 0; for (let i = 0; i < this.jelly.length; i++) n += this.jelly[i]; return n; }

    fillInitial() {
      for (let tries = 0; tries < 200; tries++) {
        for (let i = 0; i < this.grid.length; i++) {
          if (!this.cellOpen(i)) { this.grid[i] = null; continue; }
          const [r, c] = this.rc(i);
          const bad = new Set();
          if (c >= 2 && this.colorAt(i - 1) >= 0 && this.colorAt(i - 1) === this.colorAt(i - 2)) bad.add(this.colorAt(i - 1));
          if (r >= 2 && this.colorAt(i - this.C) >= 0 && this.colorAt(i - this.C) === this.colorAt(i - 2 * this.C)) bad.add(this.colorAt(i - this.C));
          let col;
          do { col = Math.floor(this.rand() * this.colors); } while (bad.has(col) && bad.size < this.colors);
          this.grid[i] = this.newCandy(col);
        }
        if (this.hasMove()) break;
      }
      // 食材關：開場先在最上方放一個
      if (this.ingTotal) {
        const tops = []; for (let i = 0; i < this.grid.length; i++) if (this.spawn[i] && this.grid[i] && !this.lock[i]) tops.push(i);
        if (tops.length) { const i = tops[Math.floor(this.rand() * tops.length)]; this.grid[i] = this.newIngredient(); }
      }
    }
    newIngredient() { this.ingSpawned++; this.ingSinceSpawn = 0; return { id: this.nextId++, color: -1, sp: null, ing: 1 + ((this.ingSpawned - 1) % 2) }; }
    ingOnBoard() { let n = 0; for (const c of this.grid) if (c && c.ing) n++; return n; }

    /* ---------- 連線判斷 ---------- */
    runLen(i, dr, dc) {
      const col = this.colorAt(i); if (col < 0) return 0;
      let [r, c] = this.rc(i), n = 0;
      r += dr; c += dc;
      while (this.inBoard(r, c) && this.colorAt(this.idx(r, c)) === col) { n++; r += dr; c += dc; }
      return n;
    }
    matchAt(i) {
      if (this.colorAt(i) < 0) return false;
      return this.runLen(i, 0, -1) + this.runLen(i, 0, 1) >= 2 || this.runLen(i, -1, 0) + this.runLen(i, 1, 0) >= 2;
    }
    adjacent(a, b) { const [r1, c1] = this.rc(a), [r2, c2] = this.rc(b); return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1; }
    isSpecial(cd) { return cd && (cd.sp === 'h' || cd.sp === 'v' || cd.sp === 'w' || cd.sp === 'b'); }

    canSwap(a, b) {
      if (this.over || !this.adjacent(a, b) || !this.movable(a) || !this.movable(b)) return false;
      const A = this.grid[a], B = this.grid[b];
      if (A.sp === 'b' && !B.ing) return true;
      if (B.sp === 'b' && !A.ing) return true;
      if (this.isSpecial(A) && this.isSpecial(B)) return true;
      this.grid[a] = B; this.grid[b] = A;
      const ok = this.matchAt(a) || this.matchAt(b);
      this.grid[a] = A; this.grid[b] = B;
      return ok;
    }
    allMoves() {
      const out = [];
      for (let i = 0; i < this.grid.length; i++) {
        const [r, c] = this.rc(i);
        if (c + 1 < this.C && this.canSwap(i, i + 1)) out.push([i, i + 1]);
        if (r + 1 < this.R && this.canSwap(i, i + this.C)) out.push([i, i + this.C]);
      }
      return out;
    }
    hasMove() {
      for (let i = 0; i < this.grid.length; i++) {
        const [r, c] = this.rc(i);
        if (c + 1 < this.C && this.canSwap(i, i + 1)) return true;
        if (r + 1 < this.R && this.canSwap(i, i + this.C)) return true;
      }
      return false;
    }

    findGroups() {
      const C = this.C, runs = [];
      for (let r = 0; r < this.R; r++) {
        let c = 0;
        while (c < C) {
          const col = this.colorAt(r * C + c); let e = c + 1;
          if (col >= 0) while (e < C && this.colorAt(r * C + e) === col) e++;
          if (col >= 0 && e - c >= 3) { const cells = []; for (let k = c; k < e; k++) cells.push(r * C + k); runs.push({ cells, dir: 'h', color: col }); }
          c = e;
        }
      }
      for (let c = 0; c < C; c++) {
        let r = 0;
        while (r < this.R) {
          const col = this.colorAt(r * C + c); let e = r + 1;
          if (col >= 0) while (e < this.R && this.colorAt(e * C + c) === col) e++;
          if (col >= 0 && e - r >= 3) { const cells = []; for (let k = r; k < e; k++) cells.push(k * C + c); runs.push({ cells, dir: 'v', color: col }); }
          r = e;
        }
      }
      // 共用格子的連線合併成一組（L / T 形）
      const parent = runs.map((_, k) => k);
      const find = k => parent[k] === k ? k : (parent[k] = find(parent[k]));
      const owner = new Map();
      runs.forEach((run, k) => run.cells.forEach(i => { if (owner.has(i)) parent[find(k)] = find(owner.get(i)); else owner.set(i, k); }));
      const groups = new Map();
      runs.forEach((run, k) => { const p = find(k); if (!groups.has(p)) groups.set(p, []); groups.get(p).push(run); });
      return [...groups.values()].map(rs => {
        const cells = new Set(); rs.forEach(r => r.cells.forEach(i => cells.add(i)));
        return { runs: rs, cells: [...cells], color: rs[0].color };
      });
    }

    // 決定這組消除會做出什麼特殊糖果、放在哪裡
    planSpecial(group, swap) {
      const longest = group.runs.reduce((a, b) => b.cells.length > a.cells.length ? b : a);
      const hasH = group.runs.some(r => r.dir === 'h'), hasV = group.runs.some(r => r.dir === 'v');
      let sp = null;
      if (longest.cells.length >= 5) sp = 'b';
      else if (hasH && hasV) sp = 'w';
      else if (longest.cells.length === 4) sp = swap ? swap.dir : (longest.dir === 'h' ? 'v' : 'h');
      if (!sp) return null;
      const ok = i => !this.lock[i];
      let pos = null;
      if (swap) for (const i of [swap.b, swap.a]) if (group.cells.includes(i) && ok(i)) { pos = i; break; }
      if (pos == null && sp === 'w') {
        const hc = new Set(group.runs.filter(r => r.dir === 'h').flatMap(r => r.cells));
        pos = group.runs.filter(r => r.dir === 'v').flatMap(r => r.cells).find(i => hc.has(i) && ok(i));
      }
      if (pos == null) { const mid = longest.cells[Math.floor(longest.cells.length / 2)]; pos = ok(mid) ? mid : group.cells.find(ok); }
      if (pos == null) return null;
      return { sp, pos, color: group.color, cells: group.cells };
    }

    /* ---------- 消除一個步驟 ---------- */
    // opts: { groups, armed, swap, combo, hammer }
    *doStep(opts, cascade) {
      const removed = new Map();          // i → candy
      const jellyHit = new Set(), frostHit = new Set();
      const beams = [], queue = [], created = [], hits = [];
      let gained = 0;
      const self = this;

      function countRemoved(cd) {
        if (cd.color >= 0 && cd.color < 6) { self.stats.colors[cd.color]++; for (const o of self.orders) if (o.kind === 'color' && o.color === cd.color) o.got++; }
      }
      function countSpecial(kind) {
        self.stats[kind]++; for (const o of self.orders) if (o.kind === kind) o.got++;
      }
      function hit(i, fromMatch) {
        if (i < 0 || !self.play[i]) return;
        if (self.frost[i]) {
          if (frostHit.has(i)) return;
          frostHit.add(i); self.frost[i]--; gained += SCORE.frost; hits.push({ i, kind: 'frost' }); return;
        }
        const cd = self.grid[i];
        if (cd && self.lock[i]) { self.lock[i] = 0; gained += SCORE.lock; hits.push({ i, kind: 'lock' }); return; }
        if (self.jelly[i] && !jellyHit.has(i) && (cd ? !cd.ing : !fromMatch)) { jellyHit.add(i); self.jelly[i]--; gained += SCORE.jelly; hits.push({ i, kind: 'jelly' }); }
        if (!cd || cd.ing || removed.has(i)) return;
        if (cd.sp === 'w' || cd.sp === 'W') {                        // 包裝糖果：先炸一次，留在原地，下一輪再炸
          if (cd.armedNow) return;
          cd.armedNow = true; queue.push({ i, kind: cd.sp }); return;
        }
        removed.set(i, cd); countRemoved(cd);
        if (cd.sp === 'h' || cd.sp === 'v' || cd.sp === 'b') queue.push({ i, kind: cd.sp });
        if (cd.sp === 'wa' || cd.sp === 'Wa') queue.push({ i, kind: cd.sp });
      }
      const square = (i, rad) => { const [r, c] = self.rc(i); for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) if (self.inBoard(r + dr, c + dc)) hit(self.idx(r + dr, c + dc)); };
      const row = r => { for (let c = 0; c < self.C; c++) hit(self.idx(r, c)); };
      const col = c => { for (let r = 0; r < self.R; r++) hit(self.idx(r, c)); };
      const mostColor = () => {
        const n = new Array(6).fill(0); self.grid.forEach((cd, i) => { if (!removed.has(i)) { const k = self.colorAt(i); if (k >= 0) n[k]++; } });
        let best = 0; n.forEach((v, k) => { if (v > n[best]) best = k; }); return best;
      };
      const allOfColor = color => { const out = []; self.grid.forEach((cd, i) => { if (cd && !cd.ing && cd.color === color && !removed.has(i)) out.push(i); }); return out; };

      function trigger({ i, kind }) {
        const [r, c] = self.rc(i);
        if (kind === 'h') { countSpecial('striped'); beams.push({ i, kind: 'h' }); row(r); }
        else if (kind === 'v') { countSpecial('striped'); beams.push({ i, kind: 'v' }); col(c); }
        else if (kind === 'w' || kind === 'W') {
          const cd = self.grid[i]; countSpecial('wrapped'); if (cd.color >= 0) countRemoved(cd);
          beams.push({ i, kind: 'w', rad: kind === 'W' ? 2 : 1 }); square(i, kind === 'W' ? 2 : 1);
          cd.sp = kind === 'W' ? 'Wa' : 'wa'; cd.color = -1;               // 進入「待第二次爆炸」狀態
        } else if (kind === 'wa' || kind === 'Wa') {
          beams.push({ i, kind: 'w', rad: kind === 'Wa' ? 2 : 1 }); square(i, kind === 'Wa' ? 2 : 1);
        } else if (kind === 'b') {
          countSpecial('bomb'); const color = mostColor(); beams.push({ i, kind: 'b', color });
          allOfColor(color).forEach(j => hit(j));
        }
      }

      // 1) 組合技（交換兩顆特殊糖果，或彩虹糖交換）
      if (opts.combo) {
        const { kind, at, other, A, B } = opts.combo;
        removed.set(at, self.grid[at]); removed.set(other, self.grid[other]);
        const [r, c] = self.rc(at);
        if (kind === 'bb') {
          countSpecial('bomb'); countSpecial('bomb'); beams.push({ i: at, kind: 'bb' });
          for (let i = 0; i < self.grid.length; i++) hit(i);
        } else if (kind === 'b+') {
          const bomb = A.sp === 'b' ? A : B, tgt = bomb === A ? B : A;
          countSpecial('bomb'); beams.push({ i: at, kind: 'b', color: tgt.color });
          if (!tgt.sp) { countRemoved(tgt); allOfColor(tgt.color).forEach(j => hit(j)); }
          else {
            // 彩虹 + 條紋 / 包裝：該色全部變成同種特殊糖果再一起引爆
            removed.delete(bomb === A ? other : at);
            const list = allOfColor(tgt.color);
            list.forEach(j => { const cd = self.grid[j]; if (!self.lock[j]) cd.sp = tgt.sp === 'w' ? 'w' : (self.rand() < .5 ? 'h' : 'v'); });
            const tPos = bomb === A ? other : at;
            if (!list.includes(tPos)) list.push(tPos);
            list.forEach(j => hit(j));
          }
        } else if (kind === 'ss') {
          countSpecial('striped'); countSpecial('striped');
          beams.push({ i: at, kind: 'h' }, { i: at, kind: 'v' }); row(r); col(c);
        } else if (kind === 'sw') {
          countSpecial('striped'); countSpecial('wrapped');
          for (const d of [-1, 0, 1]) {
            if (r + d >= 0 && r + d < self.R) { beams.push({ i: self.idx(r + d, c), kind: 'h' }); row(r + d); }
            if (c + d >= 0 && c + d < self.C) { beams.push({ i: self.idx(r, c + d), kind: 'v' }); col(c + d); }
          }
        } else if (kind === 'ww') {
          countSpecial('wrapped');
          removed.delete(at);
          const big = self.grid[at]; big.sp = 'W'; big.armedNow = false;
          hit(at);
        }
      }

      // 1b) 道具：棒棒糖槌子敲一格
      if (opts.hammer != null) hit(opts.hammer);

      // 2) 上一輪留下的包裝糖果第二次爆炸
      for (const i of (opts.armed || [])) hit(i);

      // 3) 一般連線
      const plans = [];
      for (const g of (opts.groups || [])) {
        const plan = this.planSpecial(g, opts.swap);
        if (plan) plans.push(plan);
        for (const i of g.cells) hit(i, true);
        // 相鄰糖霜受損
        for (const i of g.cells) {
          const [r, c] = this.rc(i);
          for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (!this.inBoard(r + dr, c + dc)) continue;
            const j = this.idx(r + dr, c + dc);
            if (this.frost[j]) hit(j);
          }
        }
      }

      // 4) 連鎖引爆
      while (queue.length) trigger(queue.shift());

      // 5) 移除、放上新特殊糖果
      for (const [i, cd] of removed) { if (this.grid[i] === cd) this.grid[i] = null; }
      for (const cd of this.grid) if (cd) cd.armedNow = false;
      for (const p of plans) {
        if (this.grid[p.pos]) {                          // 原位置還有東西（例如包裝糖果待爆）→ 換到同組空出來的格子
          const alt = p.cells.find(j => !this.grid[j] && this.cellOpen(j) && !this.lock[j]);
          if (alt == null) continue;
          p.pos = alt;
        }
        const cd = this.newCandy(p.sp === 'b' ? -1 : p.color, p.sp);
        this.grid[p.pos] = cd; created.push({ i: p.pos, candy: cd });
        gained += p.sp === 'b' ? SCORE.bomb : p.sp === 'w' ? SCORE.wrapped : SCORE.striped;
      }
      gained += removed.size * SCORE.candy * cascade;
      this.score += gained;
      yield { t: 'clear', removed: [...removed].map(([i, candy]) => ({ i, candy })), created, beams, hits, gained, cascade };
    }

    /* ---------- 掉落與補充 ---------- */
    settle() {
      const moves = [], spawned = [];
      const C = this.C;
      let changed = true, guard = 0;
      while (changed && guard++ < 500) {
        changed = false;
        for (let r = this.R - 1; r >= 0; r--) for (let c = 0; c < C; c++) {
          const i = r * C + c;
          if (!this.cellOpen(i) || this.grid[i]) continue;
          const up = i - C;
          if (r > 0 && this.play[up] && !this.frost[up]) {
            if (this.grid[up] && !this.lock[up]) { this.grid[i] = this.grid[up]; this.grid[up] = null; moves.push({ id: this.grid[i].id, from: up, to: i }); changed = true; }
          } else if (this.spawn[i]) {
            this.grid[i] = this.spawnCandy(); spawned.push({ id: this.grid[i].id, to: i }); changed = true;
          }
        }
        if (changed) continue;
        // 斜向補位：上方被擋住（洞、糖霜、鎖鏈）時，從左上 / 右上滑下來
        for (let r = this.R - 1; r >= 1 && !changed; r--) for (let c = 0; c < C && !changed; c++) {
          const i = r * C + c;
          if (!this.cellOpen(i) || this.grid[i]) continue;
          const up = i - C;
          const upBlocked = !this.play[up] || this.frost[up] || (this.grid[up] && this.lock[up]) || (!this.grid[up] && !this.canReceive(up));
          if (!upBlocked) continue;
          for (const dc of (this.rand() < .5 ? [-1, 1] : [1, -1])) {
            const cc = c + dc; if (cc < 0 || cc >= C) continue;
            const src = (r - 1) * C + cc, side = r * C + cc;
            if (!this.grid[src] || this.lock[src] || this.frost[src] || !this.play[src]) continue;
            if (this.cellOpen(side) && !this.grid[side]) continue;          // 它自己會直直掉
            this.grid[i] = this.grid[src]; this.grid[src] = null; moves.push({ id: this.grid[i].id, from: src, to: i }); changed = true; break;
          }
        }
        if (changed) continue;
        // 橫向補位：上面和斜上都補不到時，由旁邊「上方還補得到」的糖果滑進來
        for (let r = this.R - 1; r >= 0 && !changed; r--) for (let c = 0; c < C && !changed; c++) {
          const i = r * C + c;
          if (!this.cellOpen(i) || this.grid[i] || this.canReceive(i)) continue;
          // 沿著同一列往左右找最近一個「挪走後上方補得到」的格子，中間的糖果依序往空格滑一格
          let best = null;
          for (const dc of [-1, 1]) {
            for (let cc = c + dc, d = 1; cc >= 0 && cc < C; cc += dc, d++) {
              const k = r * C + cc;
              if (!this.cellOpen(k) || !this.grid[k] || this.lock[k]) break;
              const cd = this.grid[k]; this.grid[k] = null;
              const ok = this.canReceive(k); this.grid[k] = cd;
              if (ok) { if (!best || d < best.d) best = { dc, d }; break; }
            }
          }
          if (best) {
            for (let s = 0; s < best.d; s++) {
              const to = r * C + c + best.dc * s, from = to + best.dc;
              this.grid[to] = this.grid[from]; this.grid[from] = null; moves.push({ id: this.grid[to].id, from, to });
            }
            changed = true;
          }
        }
      }
      return { moves, spawned };
    }
    // 這格空著的話，之後有沒有辦法被補到（用來判斷斜向補位）
    canReceive(i) {
      const seen = new Set(), C = this.C;
      const ok = j => {
        if (seen.has(j)) return false; seen.add(j);
        if (!this.cellOpen(j)) return false;
        if (this.spawn[j]) return true;
        const [r, c] = this.rc(j); if (r === 0) return false;
        const up = j - C;
        if (this.play[up] && !this.frost[up]) { if (this.grid[up]) return !this.lock[up]; return ok(up); }
        return false;
      };
      return ok(i);
    }
    spawnCandy() {
      if (this.ingTotal && this.ingSpawned < this.ingTotal) {
        this.ingSinceSpawn++;
        const maxOn = this.goal.maxOnBoard || 2;
        const chance = this.ingSinceSpawn > 25 ? 1 : 0.04;
        if (this.ingOnBoard() < maxOn && this.rand() < chance) return this.newIngredient();
      }
      return this.newCandy();
    }

    *settleAll() {
      for (;;) {
        const s = this.settle();
        if (s.moves.length || s.spawned.length) yield { t: 'fall', ...s };
        // 食材抵達出口
        const out = [];
        for (let i = 0; i < this.grid.length; i++) if (this.exit[i] && this.grid[i] && this.grid[i].ing) { out.push({ i, candy: this.grid[i] }); this.grid[i] = null; }
        if (!out.length) return;
        this.ingCollected += out.length; const g = out.length * SCORE.ingredient; this.score += g;
        yield { t: 'collect', items: out, gained: g };
      }
    }

    /* ---------- 一次移動（產生器：每個階段 yield 一次給畫面播動畫） ---------- */
    comboKind(A, B) {
      if (A.sp === 'b' && B.sp === 'b') return 'bb';
      if (A.sp === 'b' || B.sp === 'b') return 'b+';
      const s = x => x.sp === 'h' || x.sp === 'v', w = x => x.sp === 'w';
      if (s(A) && s(B)) return 'ss';
      if ((s(A) && w(B)) || (w(A) && s(B))) return 'sw';
      if (w(A) && w(B)) return 'ww';
      return null;
    }
    *move(a, b, free = false) {
      if (!this.canSwap(a, b)) { yield { t: 'invalid', a, b }; return false; }
      if (!free) { this.movesLeft--; this.movesUsed++; }
      const A = this.grid[a], B = this.grid[b];
      this.grid[a] = B; this.grid[b] = A;
      yield { t: 'swap', a, b };
      const sameRow = this.rc(a)[0] === this.rc(b)[0];
      const kind = this.comboKind(A, B);
      let cascade = 1;
      if (kind) {
        yield* this.doStep({ combo: { kind, at: b, other: a, A, B } }, cascade++);
        yield* this.settleAll();
      }
      yield* this.resolve(kind ? null : { a, b, dir: sameRow ? 'h' : 'v' }, cascade);
      yield* this.afterMove();
      return true;
    }
    /* ---------- 道具 ---------- */
    // 棒棒糖槌子：敲掉一顆糖果（特殊糖果會被引爆），或敲一層糖霜／鎖鏈；不算步數
    canHammer(i) {
      if (this.over || !this.play[i]) return false;
      if (this.frost[i] || this.lock[i]) return true;
      const cd = this.grid[i]; return !!cd && !cd.ing;
    }
    *hammer(i) {
      if (!this.canHammer(i)) { yield { t: 'invalid' }; return false; }
      this.boostersUsed++;
      yield* this.doStep({ hammer: i }, 1);
      yield* this.settleAll();
      yield* this.resolve(null, 2);
      yield* this.afterMove();
      return true;
    }
    // 自由交換：任意兩顆相鄰的糖果直接交換，不用湊成三顆；不算步數
    canFreeSwap(a, b) { return !this.over && this.adjacent(a, b) && this.movable(a) && this.movable(b); }
    *freeSwap(a, b) {
      if (!this.canFreeSwap(a, b)) { yield { t: 'invalid', a, b }; return false; }
      this.boostersUsed++;
      if (this.canSwap(a, b)) return yield* this.move(a, b, true);
      const A = this.grid[a]; this.grid[a] = this.grid[b]; this.grid[b] = A;
      yield { t: 'swap', a, b };
      yield* this.afterMove();
      return true;
    }
    // 加步數（開局 +3 步、失敗後續關）
    addMoves(n) { this.movesLeft += n; this.extraMoves += n; }
    // 步數用完後續關：回到遊戲中、多 n 步（沒步可走而結束的不能續關）
    canContinue() { return this.over && !this.won && !this.stuck; }
    continueWith(n) { if (!this.canContinue()) return false; this.over = false; this.addMoves(n); return true; }
    // 開局道具：把盤面上隨機幾顆普通糖果變成特殊糖果；kinds 例如 ['b'] 或 ['h', 'w']
    placeSpecials(kinds) {
      const pool = []; this.grid.forEach((cd, i) => { if (cd && !cd.ing && !cd.sp && !this.lock[i] && !this.frost[i]) pool.push(i); });
      const out = [];
      for (const k of kinds) {
        if (!pool.length) break;
        const i = pool.splice(Math.floor(this.rand() * pool.length), 1)[0];
        const cd = this.grid[i];
        cd.sp = k === 's' ? (this.rand() < .5 ? 'h' : 'v') : k;
        if (cd.sp === 'b') cd.color = -1;
        out.push(i);
      }
      return out;
    }
    *resolve(swap, cascade = 1) {
      for (let loop = 0; loop < 60; loop++) {
        const groups = this.findGroups();
        const armed = []; this.grid.forEach((cd, i) => { if (cd && (cd.sp === 'wa' || cd.sp === 'Wa')) armed.push(i); });
        if (!groups.length && !armed.length) break;
        yield* this.doStep({ groups, armed, swap }, cascade++);
        swap = null;
        yield* this.settleAll();
      }
    }
    *afterMove() {
      if (!this.hasMove()) { this.shuffle(); yield { t: 'shuffle' }; yield* this.resolve(null); }
      if (this.stuck && !this.hasMove()) { this.over = true; yield { t: 'end', won: false, stuck: true }; return; }
      const done = this.goalDone();
      if (done && this.goal.type !== 'score') { this.won = true; yield* this.sugarRush(); this.over = true; yield { t: 'end', won: true }; return; }
      if (this.movesLeft <= 0) {
        if (this.goal.type === 'score' && this.score >= this.level.stars[0]) { this.won = true; yield* this.sugarRush(); }
        this.over = true; yield { t: 'end', won: this.won };
      }
    }
    goalDone() {
      const g = this.goal;
      if (g.type === 'jelly') return this.jellyLeft() === 0;
      if (g.type === 'ingredients') return this.ingCollected >= this.ingTotal;
      if (g.type === 'order') return this.orders.every(o => o.got >= o.n);
      if (g.type === 'score') return this.score >= this.level.stars[0];
      return false;
    }
    // 過關後：剩餘步數變成條紋糖果並全部引爆
    *sugarRush() {
      yield { t: 'bonusStart' };
      let guard = 0;
      while (guard++ < 40) {
        const spec = []; this.grid.forEach((cd, i) => { if (cd && !cd.ing && cd.sp && cd.sp !== 'b') spec.push(i); });
        const bombs = []; this.grid.forEach((cd, i) => { if (cd && cd.sp === 'b') bombs.push(i); });
        if (this.movesLeft > 0) {
          const pool = []; this.grid.forEach((cd, i) => { if (cd && !cd.ing && !cd.sp && !this.lock[i]) pool.push(i); });
          const n = Math.min(this.movesLeft, pool.length, 4);
          const made = [];
          for (let k = 0; k < n; k++) {
            const j = pool.splice(Math.floor(this.rand() * pool.length), 1)[0];
            this.grid[j].sp = this.rand() < .5 ? 'h' : 'v'; made.push(j); this.movesLeft--; this.score += 3 * SCORE.striped;
          }
          yield { t: 'bonusMake', cells: made };
          continue;
        }
        const all = spec.concat(bombs);
        if (!all.length) break;
        // 一次引爆全部特殊糖果
        yield* this.doStep({ armed: all }, 1);
        yield* this.settleAll();
        yield* this.resolve(null, 2);
      }
    }

    shuffle() {
      const cells = []; this.grid.forEach((cd, i) => { if (cd && !cd.ing && !this.lock[i] && this.cellOpen(i)) cells.push(i); });
      const candies = cells.map(i => this.grid[i]);
      for (let tries = 0; tries < 100; tries++) {
        for (let k = candies.length - 1; k > 0; k--) { const j = Math.floor(this.rand() * (k + 1)); [candies[k], candies[j]] = [candies[j], candies[k]]; }
        cells.forEach((i, k) => this.grid[i] = candies[k]);
        if (!this.findGroups().length && this.hasMove()) return;
      }
      // 太難洗開就重新上色
      for (let tries = 0; tries < 100; tries++) {
        cells.forEach(i => { if (!this.grid[i].sp) this.grid[i].color = Math.floor(this.rand() * this.colors); });
        if (!this.findGroups().length && this.hasMove()) return;
      }
      this.forceMove();
    }
    // 保證至少有一步：找一個 ┐ 形的位置，把三顆糖果塗成同色
    forceMove() {
      const C = this.C, ok = i => this.movable(i) && !this.grid[i].sp && !this.grid[i].ing;
      const pats = [];
      for (let r = 0; r < this.R; r++) for (let c = 0; c < C; c++) {
        const at = (y, x) => (y >= 0 && x >= 0 && y < this.R && x < C) ? y * C + x : -1;
        // 橫向：X X _ ，_ 下方 / 上方有 X 可換上來
        for (const dy of [1, -1]) {
          const a = at(r, c), b = at(r, c + 1), gap = at(r, c + 2), src = at(r + dy, c + 2);
          if ([a, b, gap, src].every(i => i >= 0 && ok(i))) pats.push([a, b, src, gap]);
        }
        for (const dx of [1, -1]) {
          const a = at(r, c), b = at(r + 1, c), gap = at(r + 2, c), src = at(r + 2, c + dx);
          if ([a, b, gap, src].every(i => i >= 0 && ok(i))) pats.push([a, b, src, gap]);
        }
      }
      for (let t = 0; t < pats.length; t++) {
        const [a, b, src, gap] = pats[Math.floor(this.rand() * pats.length)];
        const old = [a, b, src, gap].map(i => this.grid[i].color);
        for (let col = 0; col < this.colors; col++) {
          this.grid[a].color = this.grid[b].color = this.grid[src].color = col;
          this.grid[gap].color = (col + 1 + Math.floor(this.rand() * (this.colors - 1))) % this.colors;
          if (!this.findGroups().length && this.hasMove()) return true;
        }
        [a, b, src, gap].forEach((i, k) => this.grid[i].color = old[k]);
      }
      this.stuck = true;
      return false;
    }

    // 複製一份（電腦試算用）
    clone(seed) {
      const e = Object.create(Match3.prototype);
      Object.assign(e, this);
      e.rand = mulberry32(seed == null ? (this.rand() * 2 ** 32) >>> 0 : seed);
      for (const k of ['play', 'jelly', 'frost', 'lock', 'exit', 'spawn']) e[k] = this[k].slice();
      e.grid = this.grid.map(cd => cd && { ...cd });
      e.orders = this.orders.map(o => ({ ...o }));
      e.stats = { ...this.stats, colors: this.stats.colors.slice() };
      return e;
    }

    // 給畫面用：目前目標進度
    progress() {
      const g = this.goal;
      if (g.type === 'jelly') return { type: 'jelly', left: this.jellyLeft(), total: this.jellyTotal };
      if (g.type === 'ingredients') return { type: 'ingredients', got: this.ingCollected, total: this.ingTotal };
      if (g.type === 'order') return { type: 'order', orders: this.orders.map(o => ({ ...o })) };
      return { type: 'score', target: this.level.stars[0], score: this.score };
    }
    starsFor(score) { const s = this.level.stars; return score >= s[2] ? 3 : score >= s[1] ? 2 : score >= s[0] || (this.won && this.goal.type !== 'score') ? 1 : 0; }
  }

  // 一次跑完整個移動（給電腦模擬 / 測試用）
  Match3.prototype.playMove = function (a, b) { const g = this.move(a, b); let r; do { r = g.next(); } while (!r.done); return r.value; };
  Match3.SCORE = SCORE;
  Match3.rng = mulberry32;

  if (typeof module !== 'undefined' && module.exports) module.exports = Match3;
  else root.Match3 = Match3;
})(typeof window !== 'undefined' ? window : globalThis);
