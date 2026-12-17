// 甜心消消樂 — 畫面、動畫、操作、關卡地圖（規則在 engine.js，關卡在 levels.js）
(() => {
  const PALETTE = [
    { base: '#ff4d5e', light: '#ffb3bb', dark: '#c21f35', name: '紅' },      // 圓
    { base: '#ff9a1f', light: '#ffd29a', dark: '#c7640a', name: '橘' },      // 方
    { base: '#ffd21f', light: '#fff2a6', dark: '#c79a00', name: '黃' },      // 星
    { base: '#3fcf6b', light: '#b5f5c8', dark: '#1d8f42', name: '綠' },      // 六角
    { base: '#3a8bff', light: '#b3d3ff', dark: '#1a56c2', name: '藍' },      // 水滴
    { base: '#a55cff', light: '#dcc2ff', dark: '#6f2bc7', name: '紫' }       // 菱形
  ];
  const CHAPTERS = ['草莓小鎮', '檸檬海灘', '薄荷森林', '藍莓湖畔', '葡萄城堡'];
  const CHEERS = [null, null, null, '讚！', '超讚！', '太神了！', '無敵！'];
  const PROGRESS_KEY = acct => `mgp_m3_${acct}`;

  /* ---------- 糖果繪製（預先畫到小畫布快取） ---------- */
  function shapePath(ctx, color, s) {
    const h = s / 2;
    ctx.beginPath();
    if (color === 0) ctx.arc(0, 0, h * .86, 0, Math.PI * 2);
    else if (color === 1) { const k = h * .78; ctx.roundRect(-k, -k, k * 2, k * 2, h * .3); }
    else if (color === 2) {
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? h * .48 : h * .92;
        i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr + h * .05) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr + h * .05);
      }
      ctx.closePath();
    } else if (color === 3) {
      for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; i ? ctx.lineTo(Math.cos(a) * h * .88, Math.sin(a) * h * .88) : ctx.moveTo(Math.cos(a) * h * .88, Math.sin(a) * h * .88); }
      ctx.closePath();
    } else if (color === 4) {
      ctx.moveTo(0, -h * .9);
      ctx.bezierCurveTo(h * .25, -h * .45, h * .82, -h * .05, h * .82, h * .3);
      ctx.arc(0, h * .3, h * .82, 0, Math.PI);
      ctx.bezierCurveTo(-h * .82, -h * .05, -h * .25, -h * .45, 0, -h * .9);
    } else {
      ctx.moveTo(0, -h * .92); ctx.lineTo(h * .82, 0); ctx.lineTo(0, h * .92); ctx.lineTo(-h * .82, 0); ctx.closePath();
    }
  }
  function paintCandy(ctx, cd, s) {
    const h = s / 2;
    if (cd.ing) {                                   // 食材：櫻桃 / 榛果
      if (cd.ing === 1) {
        ctx.strokeStyle = '#2f8f3a'; ctx.lineWidth = s * .06; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-h * .35, h * .1); ctx.quadraticCurveTo(-h * .1, -h * .7, h * .25, -h * .8); ctx.moveTo(h * .35, h * .15); ctx.quadraticCurveTo(h * .3, -h * .5, h * .25, -h * .8); ctx.stroke();
        ctx.fillStyle = '#4caf50'; ctx.beginPath(); ctx.ellipse(h * .45, -h * .78, h * .28, h * .13, -.4, 0, 7); ctx.fill();
        for (const [x, y] of [[-h * .38, h * .38], [h * .38, h * .42]]) {
          const g = ctx.createRadialGradient(x - h * .12, y - h * .12, 1, x, y, h * .42); g.addColorStop(0, '#ff8a8a'); g.addColorStop(.6, '#e0192e'); g.addColorStop(1, '#8a0010');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, h * .4, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(x - h * .13, y - h * .15, h * .1, h * .06, -.6, 0, 7); ctx.fill();
        }
      } else {
        const g = ctx.createRadialGradient(-h * .2, -h * .1, 1, 0, h * .1, h * .8); g.addColorStop(0, '#d9a066'); g.addColorStop(1, '#7a4a1e');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, h * .15, h * .68, h * .62, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#5a3412'; ctx.beginPath(); ctx.ellipse(0, -h * .35, h * .72, h * .3, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(-h * .72, -h * .36, h * 1.44, h * .12);
        ctx.strokeStyle = '#3d2208'; ctx.lineWidth = s * .05; ctx.beginPath(); ctx.moveTo(0, -h * .6); ctx.lineTo(h * .05, -h * .85); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(-h * .25, h * .05, h * .14, h * .08, -.5, 0, 7); ctx.fill();
      }
      return;
    }
    if (cd.sp === 'b') {                            // 彩虹糖
      const g = ctx.createConicGradient(0, 0, 0); PALETTE.concat(PALETTE[0]).forEach((p, k) => g.addColorStop(k / 6, p.base));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, h * .82, 0, 7); ctx.fill();
      const rg = ctx.createRadialGradient(-h * .25, -h * .3, 1, 0, 0, h * .85); rg.addColorStop(0, 'rgba(255,255,255,.85)'); rg.addColorStop(.45, 'rgba(255,255,255,.1)'); rg.addColorStop(1, 'rgba(0,0,0,.25)');
      ctx.fillStyle = rg; ctx.fill();
      ctx.strokeStyle = '#3a2a5e'; ctx.lineWidth = s * .05; ctx.stroke();
      ctx.fillStyle = '#fff'; for (const [x, y, k] of [[-.3, -.2, .09], [.28, .25, .07], [.1, -.45, .06], [-.15, .4, .05]]) { star4(ctx, x * h * 1.6, y * h * 1.6, h * k * 2.2); }
      return;
    }
    const p = PALETTE[cd.color] || PALETTE[0];
    const wrapped = cd.sp === 'w';
    const k = wrapped ? .8 : 1;
    if (wrapped) {                                  // 包裝紙兩端
      ctx.fillStyle = p.base; ctx.strokeStyle = p.dark; ctx.lineWidth = s * .04;
      for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * h * .5, 0); ctx.lineTo(d * h * .98, -h * .38); ctx.lineTo(d * h * .98, h * .38); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    }
    ctx.save(); ctx.scale(k, k);
    shapePath(ctx, cd.color, s);
    const g = ctx.createRadialGradient(-h * .3, -h * .35, h * .05, 0, 0, h);
    g.addColorStop(0, p.light); g.addColorStop(.5, p.base); g.addColorStop(1, p.dark);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = s * .045; ctx.strokeStyle = p.dark; ctx.stroke();
    if (cd.sp === 'h' || cd.sp === 'v') {           // 條紋
      ctx.save(); shapePath(ctx, cd.color, s); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = s * .1;
      for (const o of [-.42, 0, .42]) { ctx.beginPath(); if (cd.sp === 'h') { ctx.moveTo(-h, o * h); ctx.lineTo(h, o * h); } else { ctx.moveTo(o * h, -h); ctx.lineTo(o * h, h); } ctx.stroke(); }
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(-h * .28, -h * .36, h * .2, h * .11, -.6, 0, 7); ctx.fill();
    ctx.restore();
    if (wrapped) { ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = s * .06; ctx.beginPath(); ctx.arc(0, 0, h * .7, 0, 7); ctx.stroke(); }
  }
  function star4(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fill(); }
  const cache = new Map();
  function candyImage(cd, s) {
    const key = `${cd.ing}|${cd.color}|${cd.sp}|${s}`;
    let c = cache.get(key);
    if (!c) {
      c = document.createElement('canvas'); const dpr = Math.min(2, devicePixelRatio || 1);
      c.width = c.height = Math.ceil(s * dpr);
      const x = c.getContext('2d'); x.scale(dpr, dpr); x.translate(s / 2, s / 2); paintCandy(x, cd, s * .92);
      cache.set(key, c);
    }
    return c;
  }
  const iconURL = (cd, s = 28) => candyImage(cd, s).toDataURL();

  /* ---------- 進度 ---------- */
  function loadProgress() {
    const u = Store.current(); if (!u) return { max: 1, stars: {}, best: {} };
    try { return JSON.parse(localStorage.getItem(PROGRESS_KEY(u.account))) || { max: 1, stars: {}, best: {} }; } catch { return { max: 1, stars: {}, best: {} }; }
  }
  function saveProgress(p) { const u = Store.current(); if (u) try { localStorage.setItem(PROGRESS_KEY(u.account), JSON.stringify(p)); } catch {} }

  function goalText(L) {
    const g = L.goal;
    if (g.type === 'score') return `在 ${L.moves} 步內拿到 ${L.stars[0].toLocaleString()} 分`;
    if (g.type === 'jelly') return `清除所有果凍`;
    if (g.type === 'ingredients') return `把 ${g.count} 個食材送到最下面`;
    return '收集：' + g.orders.map(o => o.kind === 'color' ? `${PALETTE[o.color].name}色糖果 ×${o.n}` : `${{ striped: '條紋糖果', wrapped: '包裝糖果', bomb: '彩虹糖' }[o.kind]} ×${o.n}`).join('、');
  }
  function orderIcon(o) {
    const cd = o.kind === 'color' ? { color: o.color, sp: null, ing: 0 } : o.kind === 'bomb' ? { color: -1, sp: 'b', ing: 0 } : { color: 4, sp: o.kind === 'striped' ? 'h' : 'w', ing: 0 };
    return iconURL(cd);
  }

  /* ======================================================================= */
  function mount(stage, api) {
    stage.innerHTML = '';
    stage.classList.add('m3-stage');
    const root = document.createElement('div'); root.className = 'm3'; stage.appendChild(root);
    let raf = 0, alive = true, game = null;
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms); timers.add(t); return t; };
    const isAdmin = () => Store.current()?.role === 'admin';

    /* ---------- 關卡地圖 ---------- */
    function showMap(focus) {
      game?.destroy(); game = null;
      const P = loadProgress();
      const total = Object.values(P.stars).reduce((a, b) => a + b, 0);
      const maxOpen = isAdmin() ? 100 : Math.min(100, P.max);
      let html = `<div class="m3-maphead"><h2>🍬 甜心消消樂</h2><div class="m3-total">★ ${total} / 300</div></div>`;
      if (isAdmin()) html += `<p class="m3-note">管理員帳號：所有關卡已解鎖</p>`;
      for (let ch = 0; ch < 5; ch++) {
        html += `<div class="m3-chapter m3-ch${ch + 1}"><div class="m3-chname">第 ${ch + 1} 章・${CHAPTERS[ch]}<span>${ch * 20 + 1}–${ch * 20 + 20}</span></div><div class="m3-path">`;
        for (let k = 0; k < 20; k++) {
          const n = ch * 20 + k + 1, row = Math.floor(k / 5), col = row % 2 ? 4 - k % 5 : k % 5;
          const st = P.stars[n] || 0, open = n <= maxOpen, cur = n === Math.min(P.max, 100) && !isAdmin();
          html += `<button class="m3-node ${open ? '' : 'locked'} ${cur ? 'current' : ''} ${st ? 'done' : ''}" style="grid-row:${row + 1};grid-column:${col + 1}" data-n="${n}" ${open ? '' : 'disabled'}>
            <b>${open ? n : '🔒'}</b><i>${open ? '★'.repeat(st) + '☆'.repeat(3 - st) : ''}</i></button>`;
        }
        html += `</div></div>`;
      }
      root.innerHTML = `<div class="m3-map">${html}</div>`;
      root.querySelectorAll('.m3-node:not(.locked)').forEach(b => b.onclick = () => showIntro(+b.dataset.n));
      const target = root.querySelector(`[data-n="${focus || Math.min(P.max, 100)}"]`);
      target?.scrollIntoView({ block: 'center' });
    }

    /* ---------- 關卡說明 ---------- */
    function overlay(html) {
      const o = document.createElement('div'); o.className = 'm3-overlay'; o.innerHTML = `<div class="m3-panel">${html}</div>`;
      root.appendChild(o); return o;
    }
    function showIntro(n) {
      const L = Match3Levels[n - 1];
      const P = loadProgress(); const st = P.stars[n] || 0;
      const o = overlay(`<h3>第 ${n} 關</h3><div class="m3-stars big">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div>
        <p class="m3-goal">${goalText(L)}</p>
        <div class="m3-meta"><span>步數 <b>${L.moves}</b></span><span>★ ${L.stars[0].toLocaleString()}</span><span>★★ ${L.stars[1].toLocaleString()}</span><span>★★★ ${L.stars[2].toLocaleString()}</span></div>
        ${L.goal.type !== 'score' ? '<p class="m3-small">完成目標就過關（一星），分數越高星星越多</p>' : ''}
        ${P.best[n] ? `<p class="m3-small">最高分 ${P.best[n].toLocaleString()}</p>` : ''}
        <div class="m3-btns"><button class="btn ghost" data-a="map">地圖</button><button class="btn gold" data-a="go">開始</button></div>`);
      o.querySelector('[data-a=map]').onclick = () => o.remove();
      o.querySelector('[data-a=go]').onclick = () => { o.remove(); startLevel(n); };
    }

    /* ---------- 遊戲 ---------- */
    function startLevel(n) {
      game?.destroy();
      game = createGame(n);
      root._game = game;          // 方便除錯／自動測試
    }

    function createGame(n) {
      const L = Match3Levels[n - 1];
      const eng = new Match3(L);
      root.innerHTML = `
        <div class="m3-game">
          <div class="m3-top">
            <button class="btn ghost small" data-a="map">‹ 地圖</button>
            <div class="m3-lv">第 ${n} 關</div>
            <button class="btn ghost small" data-a="retry">↻ 重來</button>
          </div>
          <div class="m3-hud">
            <div class="m3-box m3-moves"><small>步數</small><b id="m3-moves">${eng.movesLeft}</b></div>
            <div class="m3-box m3-score"><small>分數</small><b id="m3-score">0</b>
              <div class="m3-bar"><div class="m3-fill" id="m3-fill"></div>${L.stars.map((s, k) => `<i style="left:${Math.min(98, s / L.stars[2] * 100)}%" data-k="${k}">★</i>`).join('')}</div></div>
            <div class="m3-box m3-goals" id="m3-goals"></div>
          </div>
          <div class="m3-boardwrap"><canvas class="m3-canvas"></canvas><div class="m3-banner" id="m3-banner"></div></div>
          <p class="m3-goalline">${goalText(L)}</p>
        </div>`;
      root.querySelector('[data-a=map]').onclick = () => showMap(n);
      root.querySelector('[data-a=retry]').onclick = () => { if (!busy || eng.over) startLevel(n); };

      const cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
      const wrap = root.querySelector('.m3-boardwrap');
      let S = 48, padB = 0, dpr = 1;
      function layout() {
        const avail = Math.min(wrap.clientWidth || 520, 560);
        S = Math.max(30, Math.min(62, Math.floor(avail / eng.C)));
        padB = eng.ingTotal ? Math.round(S * .35) : 4;
        dpr = Math.min(2, devicePixelRatio || 1);
        cv.width = eng.C * S * dpr; cv.height = (eng.R * S + padB) * dpr;
        cv.style.width = eng.C * S + 'px'; cv.style.height = eng.R * S + padB + 'px';
        cache.clear();
      }
      layout();
      const onResize = () => layout();
      window.addEventListener('resize', onResize);

      /* 精靈（每顆糖果的顯示位置） */
      const sprites = new Map();      // id → {x,y,v,scale,cd}
      let dying = [], particles = [], beams = [], popups = [], flashes = [];
      let selected = -1, hint = null, lastAction = performance.now(), busy = false, swapFake = null;
      const colStart = new Array(eng.C).fill(0);
      for (let c = 0; c < eng.C; c++) { for (let r = 0; r < eng.R; r++) if (eng.play[r * eng.C + c]) { colStart[c] = r; break; } }

      function syncSprites(newCols) {
        const seen = new Set();
        const fresh = {};
        eng.grid.forEach((cd, i) => {
          if (!cd) return;
          seen.add(cd.id);
          if (!sprites.has(cd.id)) { const c = i % eng.C; fresh[c] = (fresh[c] || 0) + 1; }
        });
        eng.grid.forEach((cd, i) => {
          if (!cd) return;
          const r = Math.floor(i / eng.C), c = i % eng.C;
          let s = sprites.get(cd.id);
          if (!s) {
            const k = newCols ? (fresh[c] || 1) : 0;
            s = { x: c, y: newCols ? r - k - .2 : r, v: 0, scale: newCols ? 1 : 0, cd };
            sprites.set(cd.id, s);
          }
          s.cd = cd; s.tx = c; s.ty = r;
        });
        for (const id of [...sprites.keys()]) if (!seen.has(id)) sprites.delete(id);
      }
      syncSprites(false);
      sprites.forEach(s => s.scale = 0);           // 開場彈出

      function settled() {
        for (const s of sprites.values()) if (Math.abs(s.x - s.tx) > .01 || Math.abs(s.y - s.ty) > .01 || s.scale < .99) return false;
        return !dying.length && (!swapFake);
      }
      const waitSettle = (min = 0) => new Promise(res => {
        const t0 = performance.now();
        const chk = () => { if (!alive) return res(); if (settled() && performance.now() - t0 >= min) res(); else requestAnimationFrame(chk); };
        chk();
      });
      const wait = ms => new Promise(res => later(res, ms));

      /* 每一幀 */
      let prev = performance.now();
      function frame(now) {
        if (!alive) return;
        const dt = Math.min(.05, (now - prev) / 1000); prev = now;
        // 移動
        for (const s of sprites.values()) {
          if (s.scale < 1) s.scale = Math.min(1, s.scale + dt * 5);
          const dx = s.tx - s.x, dy = s.ty - s.y, dist = Math.hypot(dx, dy);
          if (dist < .005) { s.x = s.tx; s.y = s.ty; s.v = 0; continue; }
          s.v = Math.min(22, (s.v || 5) + dt * 45);
          const step = Math.min(dist, s.v * dt);
          s.x += dx / dist * step; s.y += dy / dist * step;
        }
        if (swapFake) {
          swapFake.t += dt / .14;
          if (swapFake.t >= 2) swapFake = null;
        }
        dying = dying.filter(d => (d.t += dt / .25) < 1);
        particles = particles.filter(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 9 * dt; return p.t < p.life; });
        beams = beams.filter(b => (b.t += dt / .4) < 1);
        popups = popups.filter(p => (p.t += dt / .9) < 1);
        flashes = flashes.filter(f => (f.t += dt / .5) < 1);
        // 提示
        if (!busy && !eng.over && !hint && now - lastAction > 6000) { const mv = eng.allMoves(); if (mv.length) hint = mv[Math.floor(Math.random() * mv.length)]; }
        draw(now / 1000);
        raf = requestAnimationFrame(frame);
      }

      function cellRect(r, c) { return [c * S, r * S, S, S]; }
      function draw(t) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, eng.C * S, eng.R * S + padB);
        const g = 2;
        // 格子
        for (let i = 0; i < eng.grid.length; i++) {
          if (!eng.play[i]) continue;
          const r = Math.floor(i / eng.C), c = i % eng.C, [x, y] = cellRect(r, c);
          ctx.fillStyle = (r + c) % 2 ? 'rgba(255,255,255,.78)' : 'rgba(255,255,255,.62)';
          ctx.beginPath(); ctx.roundRect(x + g / 2, y + g / 2, S - g, S - g, S * .16); ctx.fill();
          if (eng.jelly[i]) {
            ctx.fillStyle = eng.jelly[i] === 2 ? 'rgba(214,44,140,.55)' : 'rgba(255,105,180,.38)';
            ctx.beginPath(); ctx.roundRect(x + g, y + g, S - g * 2, S - g * 2, S * .16); ctx.fill();
            if (eng.jelly[i] === 2) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.stroke(); }
          }
          if (eng.exit[i]) {
            ctx.fillStyle = '#2f9e5a';
            ctx.beginPath(); ctx.moveTo(x + S * .3, y + S + 2); ctx.lineTo(x + S * .7, y + S + 2); ctx.lineTo(x + S * .5, y + S + padB - 2); ctx.closePath(); ctx.fill();
          }
        }
        // 選取框
        if (selected >= 0) {
          const [x, y] = cellRect(Math.floor(selected / eng.C), selected % eng.C);
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x + 3, y + 3, S - 6, S - 6, S * .18); ctx.stroke();
        }
        // 糖果
        const wig = hint && !busy ? Math.sin(t * 14) * .06 : 0;
        for (const s of sprites.values()) {
          let x = s.x, y = s.y;
          if (swapFake && swapFake.ids.includes(s.cd.id)) {
            const k = swapFake.t < 1 ? swapFake.t : 2 - swapFake.t, other = swapFake.ids[0] === s.cd.id ? 1 : 0;
            const o = swapFake.pos[other], me = swapFake.pos[1 - other];
            x = me[1] + (o[1] - me[1]) * k * .5; y = me[0] + (o[0] - me[0]) * k * .5;
          }
          if (y < -1) continue;
          let sc = s.scale;
          if (hint && (eng.grid[hint[0]] === s.cd || eng.grid[hint[1]] === s.cd)) sc *= 1 + wig;
          const armed = s.cd.sp === 'wa' || s.cd.sp === 'Wa';
          const px = (x + .5) * S, py = (y + .5) * S;
          ctx.save();
          if (y < colStart[Math.round(x)] - .02) { ctx.beginPath(); ctx.rect(0, colStart[Math.round(x)] * S, eng.C * S, eng.R * S); ctx.clip(); }
          if (armed) {
            const pr = .75 + .15 * Math.sin(t * 18);
            const rg = ctx.createRadialGradient(px, py, 1, px, py, S * .5 * pr);
            rg.addColorStop(0, '#fff'); rg.addColorStop(.5, '#ffe066'); rg.addColorStop(1, 'rgba(255,120,0,0)');
            ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(px, py, S * .5 * pr, 0, 7); ctx.fill();
          } else {
            const img = candyImage(s.cd, S);
            const sz = S * sc;
            if (s.cd.sp === 'b') { ctx.translate(px, py); ctx.rotate(t * 1.5); ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz); }
            else ctx.drawImage(img, px - sz / 2, py - sz / 2, sz, sz);
          }
          ctx.restore();
        }
        // 消失中的糖果
        for (const d of dying) {
          const sz = S * (d.t < .3 ? 1 + d.t : 1.3 * (1 - (d.t - .3) / .7));
          ctx.globalAlpha = 1 - d.t * .6;
          ctx.drawImage(candyImage(d.cd, S), (d.x + .5) * S - sz / 2, (d.y + .5) * S - sz / 2, sz, sz);
          ctx.globalAlpha = 1;
        }
        // 糖霜、鎖鏈
        for (let i = 0; i < eng.grid.length; i++) {
          if (!eng.play[i]) continue;
          const r = Math.floor(i / eng.C), c = i % eng.C, [x, y] = cellRect(r, c);
          if (eng.frost[i]) {
            const L = eng.frost[i];
            const fg = ctx.createLinearGradient(x, y, x + S, y + S);
            fg.addColorStop(0, '#ffffff'); fg.addColorStop(1, L === 3 ? '#9fc8ef' : L === 2 ? '#c4def5' : '#e6f2fc');
            ctx.fillStyle = fg; ctx.beginPath(); ctx.roundRect(x + 3, y + 3, S - 6, S - 6, S * .14); ctx.fill();
            ctx.strokeStyle = '#8fb6dc'; ctx.lineWidth = 2; ctx.stroke();
            ctx.strokeStyle = 'rgba(120,160,200,.6)'; ctx.lineWidth = 1.5;
            for (let k = 0; k < L; k++) { ctx.beginPath(); ctx.moveTo(x + S * (.25 + k * .2), y + S * .2); ctx.lineTo(x + S * (.4 + k * .15), y + S * .55); ctx.lineTo(x + S * (.3 + k * .2), y + S * .8); ctx.stroke(); }
            ctx.fillStyle = '#4f7cab'; ctx.font = `bold ${Math.round(S * .26)}px sans-serif`; ctx.textAlign = 'right'; ctx.fillText(L, x + S - 7, y + S - 7); ctx.textAlign = 'start';
          }
          if (eng.lock[i]) {
            ctx.strokeStyle = 'rgba(70,60,80,.85)'; ctx.lineWidth = S * .07; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(x + S * .12, y + S * .12); ctx.lineTo(x + S * .88, y + S * .88); ctx.moveTo(x + S * .88, y + S * .12); ctx.lineTo(x + S * .12, y + S * .88); ctx.stroke();
            ctx.fillStyle = '#5a4a66'; ctx.beginPath(); ctx.roundRect(x + S * .38, y + S * .45, S * .24, S * .2, 3); ctx.fill();
            ctx.strokeStyle = '#5a4a66'; ctx.lineWidth = S * .04; ctx.beginPath(); ctx.arc(x + S * .5, y + S * .45, S * .08, Math.PI, 0); ctx.stroke();
          }
        }
        // 特效
        for (const b of beams) {
          const a = 1 - b.t; const [r, c] = [Math.floor(b.i / eng.C), b.i % eng.C];
          ctx.save(); ctx.globalAlpha = a;
          if (b.kind === 'h' || b.kind === 'v') {
            const gw = S * (.5 + b.t * .3);
            const lg = b.kind === 'h' ? ctx.createLinearGradient(0, (r + .5) * S - gw / 2, 0, (r + .5) * S + gw / 2) : ctx.createLinearGradient((c + .5) * S - gw / 2, 0, (c + .5) * S + gw / 2, 0);
            lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,255,230,1)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = lg;
            if (b.kind === 'h') ctx.fillRect(0, (r + .5) * S - gw / 2, eng.C * S, gw); else ctx.fillRect((c + .5) * S - gw / 2, 0, gw, eng.R * S);
          } else if (b.kind === 'w') {
            const rad = ((b.rad || 1) + .5) * S * (.6 + b.t * .6);
            const rg = ctx.createRadialGradient((c + .5) * S, (r + .5) * S, 1, (c + .5) * S, (r + .5) * S, rad);
            rg.addColorStop(0, 'rgba(255,255,255,.9)'); rg.addColorStop(.6, 'rgba(255,200,80,.6)'); rg.addColorStop(1, 'rgba(255,120,0,0)');
            ctx.fillStyle = rg; ctx.beginPath(); ctx.arc((c + .5) * S, (r + .5) * S, rad, 0, 7); ctx.fill();
          } else {
            ctx.strokeStyle = b.color >= 0 ? PALETTE[b.color].base : '#fff'; ctx.lineWidth = 4;
            for (let k = 0; k < 12; k++) { const ang = k / 12 * Math.PI * 2 + b.t; ctx.beginPath(); ctx.moveTo((c + .5) * S, (r + .5) * S); ctx.lineTo((c + .5) * S + Math.cos(ang) * S * 6 * b.t, (r + .5) * S + Math.sin(ang) * S * 6 * b.t); ctx.stroke(); }
          }
          ctx.restore();
        }
        for (const p of particles) { ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x * S, p.y * S, p.size, 0, 7); ctx.fill(); }
        ctx.globalAlpha = 1;
        ctx.textAlign = 'center';
        for (const p of popups) {
          ctx.globalAlpha = 1 - p.t; ctx.font = `900 ${Math.round(S * (p.big ? .55 : .38))}px sans-serif`;
          ctx.lineWidth = 4; ctx.strokeStyle = '#7a3b00'; ctx.fillStyle = p.big ? '#ffe600' : '#fff';
          ctx.strokeText(p.text, p.x * S, (p.y - p.t * .8) * S); ctx.fillText(p.text, p.x * S, (p.y - p.t * .8) * S);
        }
        ctx.globalAlpha = 1; ctx.textAlign = 'start';
        for (const f of flashes) { ctx.fillStyle = `rgba(255,255,255,${.6 * (1 - f.t)})`; ctx.fillRect(0, 0, eng.C * S, eng.R * S); }
      }

      /* HUD */
      const $m = root.querySelector('#m3-moves'), $s = root.querySelector('#m3-score'), $f = root.querySelector('#m3-fill'), $g = root.querySelector('#m3-goals');
      let shownScore = 0;
      function hud() {
        $m.textContent = eng.movesLeft;
        root.querySelector('.m3-moves').classList.toggle('low', eng.movesLeft <= 5);
        $f.style.width = Math.min(100, eng.score / L.stars[2] * 100) + '%';
        root.querySelectorAll('.m3-bar i').forEach((s, k) => s.classList.toggle('on', eng.score >= L.stars[k]));
        const p = eng.progress();
        if (p.type === 'score') $g.innerHTML = `<small>目標</small><b>${p.target.toLocaleString()}</b>`;
        else if (p.type === 'jelly') $g.innerHTML = `<small>果凍</small><span class="m3-gi"><i class="m3-jellyicon"></i><b>${p.left}</b></span>`;
        else if (p.type === 'ingredients') $g.innerHTML = `<small>食材</small><span class="m3-gi"><img src="${iconURL({ ing: 1 })}"><b>${p.got}/${p.total}</b></span>`;
        else $g.innerHTML = `<small>收集</small><span class="m3-orders">${p.orders.map(o => `<span class="m3-gi ${o.got >= o.n ? 'ok' : ''}"><img src="${orderIcon(o)}"><b>${o.got >= o.n ? '✓' : o.n - o.got}</b></span>`).join('')}</span>`;
      }
      function tickScore() {
        if (!alive) return;
        if (shownScore !== eng.score) { shownScore += Math.ceil((eng.score - shownScore) / 6); if (Math.abs(eng.score - shownScore) < 3) shownScore = eng.score; $s.textContent = shownScore.toLocaleString(); }
        later(tickScore, 30);
      }
      hud(); tickScore();
      const banner = (text, ms = 900) => { const b = root.querySelector('#m3-banner'); b.textContent = text; b.classList.add('on'); later(() => b.classList.remove('on'), ms); };

      /* 執行一次移動並播放動畫 */
      async function run(a, b) {
        busy = true; hint = null; selected = -1;
        const gen = eng.move(a, b);
        for (let r = gen.next(); !r.done && alive; r = gen.next()) {
          const ev = r.value;
          if (ev.t === 'swap') { syncSprites(false); await waitSettle(); }
          else if (ev.t === 'clear') {
            for (const { i, candy } of ev.removed) {
              const s = sprites.get(candy.id); const x = s ? s.x : i % eng.C, y = s ? s.y : Math.floor(i / eng.C);
              dying.push({ cd: candy, x, y, t: 0 }); sprites.delete(candy.id);
              const col = candy.color >= 0 ? PALETTE[candy.color].base : '#fff';
              for (let k = 0; k < 6; k++) particles.push({ x: x + .5, y: y + .5, vx: (Math.random() - .5) * 6, vy: (Math.random() - .9) * 5, t: 0, life: .5 + Math.random() * .3, color: col, size: 2 + Math.random() * 3 });
            }
            for (const h of ev.hits) if (h.kind === 'frost') { const x = h.i % eng.C + .5, y = Math.floor(h.i / eng.C) + .5; for (let k = 0; k < 8; k++) particles.push({ x, y, vx: (Math.random() - .5) * 7, vy: (Math.random() - .8) * 6, t: 0, life: .6, color: '#e6f2fc', size: 3 + Math.random() * 3 }); }
            for (const bm of ev.beams) { beams.push({ ...bm, t: 0 }); if (bm.kind === 'bb') flashes.push({ t: 0 }); }
            syncSprites(false);
            for (const c of ev.created) { const s = sprites.get(c.candy.id); if (s) s.scale = .2; }
            if (ev.removed.length) {
              const cx = ev.removed.reduce((a, b) => a + b.i % eng.C, 0) / ev.removed.length + .5, cy = ev.removed.reduce((a, b) => a + Math.floor(b.i / eng.C), 0) / ev.removed.length + .5;
              popups.push({ text: '+' + ev.gained, x: cx, y: cy, t: 0 });
            }
            if (CHEERS[Math.min(6, ev.cascade)] && ev.cascade >= 3) banner(CHEERS[Math.min(6, ev.cascade)], 700);
            hud();
            await wait(ev.beams.length ? 260 : 170);
          }
          else if (ev.t === 'fall') { syncSprites(true); await waitSettle(); }
          else if (ev.t === 'collect') {
            for (const { candy, i } of ev.items) { const s = sprites.get(candy.id); dying.push({ cd: candy, x: s ? s.x : i % eng.C, y: s ? s.y : Math.floor(i / eng.C), t: 0 }); sprites.delete(candy.id); popups.push({ text: '+1000', x: i % eng.C + .5, y: Math.floor(i / eng.C) + .5, t: 0, big: true }); }
            hud(); await wait(300);
          }
          else if (ev.t === 'shuffle') { banner('沒有可以消的了，洗牌！', 1200); syncSprites(false); await waitSettle(500); }
          else if (ev.t === 'bonusStart') { hud(); banner('甜蜜狂歡！', 1400); await wait(900); }
          else if (ev.t === 'bonusMake') { hud(); for (const i of ev.cells) { const s = sprites.get(eng.grid[i]?.id); if (s) s.scale = .3; } await wait(220); }
          else if (ev.t === 'invalid') { /* 不會發生：先檢查過 canSwap */ }
        }
        if (!alive) return;
        hud(); busy = false; lastAction = performance.now();
        if (eng.over) later(() => finish(), 500);
      }
      function fakeSwap(a, b) {
        const ids = [eng.grid[a].id, eng.grid[b].id];
        swapFake = { ids, pos: [[Math.floor(a / eng.C), a % eng.C], [Math.floor(b / eng.C), b % eng.C]], t: 0 };
      }
      function attempt(a, b) {
        if (busy || eng.over) return;
        lastAction = performance.now(); hint = null;
        if (!eng.adjacent(a, b)) { selected = b; return; }
        if (eng.canSwap(a, b)) run(a, b);
        else { selected = -1; if (eng.movable(a) && eng.movable(b)) fakeSwap(a, b); }
      }

      /* 操作：點擊兩顆，或直接拖曳 */
      let down = null;
      const cellAt = e => {
        const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) / S, y = (e.clientY - r.top) / S;
        const c = Math.floor(x), rr = Math.floor(y);
        if (c < 0 || rr < 0 || c >= eng.C || rr >= eng.R) return -1;
        return rr * eng.C + c;
      };
      cv.onpointerdown = e => {
        if (busy || eng.over) return;
        const i = cellAt(e); if (i < 0 || !eng.play[i]) return;
        down = { i, x: e.clientX, y: e.clientY, used: false };
        cv.setPointerCapture?.(e.pointerId);
      };
      cv.onpointermove = e => {
        if (!down || down.used) return;
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (Math.hypot(dx, dy) < S * .35) return;
        down.used = true;
        const [r, c] = eng.rc(down.i);
        const [tr, tc] = Math.abs(dx) > Math.abs(dy) ? [r, c + Math.sign(dx)] : [r + Math.sign(dy), c];
        if (eng.inBoard(tr, tc)) attempt(down.i, eng.idx(tr, tc));
      };
      cv.onpointerup = () => {
        if (!down) return;
        if (!down.used) {
          if (selected >= 0 && selected !== down.i) attempt(selected, down.i);
          else selected = selected === down.i ? -1 : (eng.movable(down.i) ? down.i : -1);
        }
        down = null;
      };

      /* 結算 */
      function finish() {
        const won = eng.won, stars = won ? eng.starsFor(eng.score) : 0;
        const P = loadProgress(); const prev = P.stars[n] || 0;
        let earned = 0;
        if (won) {
          if (!prev) earned += 20;
          earned += Math.max(0, stars - prev) * 10;
          P.stars[n] = Math.max(prev, stars);
          P.best[n] = Math.max(P.best[n] || 0, eng.score);
          P.max = Math.max(P.max, Math.min(100, n + 1));
          saveProgress(P);
          if (earned) api.earn(earned, `甜心消消樂 第 ${n} 關 ${'★'.repeat(stars)}`);
        }
        const left = (() => {
          const p = eng.progress();
          if (p.type === 'jelly') return `還剩 ${p.left} 塊果凍`;
          if (p.type === 'ingredients') return `還差 ${p.total - p.got} 個食材`;
          if (p.type === 'order') return '還差：' + p.orders.filter(o => o.got < o.n).map(o => `${o.kind === 'color' ? PALETTE[o.color].name + '色' : { striped: '條紋', wrapped: '包裝', bomb: '彩虹' }[o.kind]} ${o.n - o.got}`).join('、');
          return `還差 ${(L.stars[0] - eng.score).toLocaleString()} 分`;
        })();
        const o = overlay(won
          ? `<h3>過關！</h3><div class="m3-stars big win">${[0, 1, 2].map(k => `<span class="${k < stars ? 'on' : ''}" style="animation-delay:${k * .25}s">★</span>`).join('')}</div>
             <p class="m3-final">${eng.score.toLocaleString()} 分</p>
             ${P.best[n] === eng.score && prev ? '<p class="m3-small">新紀錄！</p>' : ''}
             ${earned ? `<p class="m3-earn">+${earned} 平台點數</p>` : '<p class="m3-small">（星數沒有增加，不再加點）</p>'}
             <div class="m3-btns"><button class="btn ghost" data-a="map">地圖</button><button class="btn ghost" data-a="retry">再玩一次</button>${n < 100 ? '<button class="btn gold" data-a="next">下一關</button>' : ''}</div>`
          : `<h3>${eng.stuck ? '沒有可以移動的步數了' : '步數用完了'}</h3><p class="m3-goal">${left}</p><p class="m3-final">${eng.score.toLocaleString()} 分</p>
             <div class="m3-btns"><button class="btn ghost" data-a="map">地圖</button><button class="btn gold" data-a="retry">再試一次</button></div>`);
        o.querySelector('[data-a=map]').onclick = () => showMap(n);
        o.querySelector('[data-a=retry]').onclick = () => startLevel(n);
        o.querySelector('[data-a=next]')?.addEventListener('click', () => showIntro(n + 1));
      }

      raf = requestAnimationFrame(frame);
      return {
        destroy() { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); },
        _eng: eng, _run: run, _busy: () => busy
      };
    }

    showMap();
    return () => { alive = false; game?.destroy(); timers.forEach(clearTimeout); stage.classList.remove('m3-stage'); };
  }

  Games.candy = {
    id: 'candy', name: '甜心消消樂', icon: '🍬', tags: ['new', 'hot'],
    bg: 'linear-gradient(135deg,#ff7ab6,#ffb21e)',
    desc: '100 關三消冒險，收集星星換平台點數！',
    rule: '交換相鄰糖果，湊成 3 個以上同色就能消除。4 連做出條紋糖果、L/T 形做出包裝糖果、5 連做出彩虹糖，特殊糖果互換還有組合技。每關目標不同（分數、果凍、食材、訂單），在步數內完成就過關。首次過關 +20 點，每多一顆星 +10 點。',
    mount
  };
})();
