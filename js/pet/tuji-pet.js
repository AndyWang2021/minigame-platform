// 電子寵物「兔吉」網頁元件 <tuji-pet>
// 以原始 tuji-motion.js（<tuji-plain>）為基礎改寫：
//   ・可在整個畫面底部散步（range="screen"）
//   ・表情：眨眼、開心、愛心眼、驚訝、打瞌睡、難過
//   ・對話泡泡 say()、表情 emote()
//   ・只有身體範圍可點，不會擋住後面的按鈕
//
// 屬性
//   motion  auto（預設，走走停停）| walk（一直走）| still（回原位待著）| wave（原地揮手）
//   range   screen（整個畫面寬）| 數字（左右可走幾個身寬，預設 2）
//   assets  圖片資料夾，預設 assets/pet/
// 方法
//   pet.say('文字', 毫秒)      顯示對話泡泡
//   pet.emote('happy'|'love'|'surprised'|'sleepy'|'sad', 毫秒)
// 事件
//   pet:click   detail = { count, fly }  （連點 3 下會飛起來，fly = true）
(() => {
  if (customElements.get('tuji-pet')) return;

  const GOLD = '#ffecaa';
  const EYES = [210, 310], EYE_Y = 303, CHEEKS = [[193, 324], [329, 324]];

  class TujiPet extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot) { if (this.draw) this.frame = requestAnimationFrame(this.draw); return; }
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>
        :host{display:inline-block;width:140px;pointer-events:none;font-family:inherit}
        .mover{position:relative;will-change:transform}
        canvas{aspect-ratio:450/590;width:100%;display:block;pointer-events:none}
        .hit{position:absolute;left:20%;right:20%;top:26%;bottom:6%;border:0;padding:0;background:none;cursor:pointer;pointer-events:auto;border-radius:45% 45% 40% 40%;touch-action:manipulation}
        .hit:focus-visible{outline:3px solid #f38200;outline-offset:2px}
        .bubble{position:absolute;bottom:80%;left:50%;transform:translateX(calc(-50% + var(--dx,0px))) scale(.85);opacity:0;transition:opacity .2s,transform .2s;
          background:#fff;color:#2b2e38;border:2px solid #2b2e38;border-radius:14px;padding:6px 12px;font-size:13px;font-weight:700;line-height:1.4;
          max-width:190px;width:max-content;text-align:center;box-shadow:0 4px 12px rgba(0,0,0,.12);pointer-events:none}
        .bubble.on{opacity:1;transform:translateX(calc(-50% + var(--dx,0px))) scale(1)}
        .bubble::after{content:"";position:absolute;left:calc(50% - var(--dx,0px));bottom:-8px;width:12px;height:12px;background:#fff;border:2px solid #2b2e38;border-top:0;border-left:0;transform:translateX(-50%) rotate(45deg)}
        @media(max-width:999px), (max-height:600px){
          :host([playing]) .bubble{left:auto;right:100%;bottom:16%;transform:none;max-width:min(210px,62vw);font-size:12px;padding:5px 9px}
          :host([playing]) .bubble::after{left:100%;bottom:10px;transform:translateX(-50%) rotate(-45deg)}
        }
      </style>
      <div class="mover"><div class="bubble" role="status" aria-live="polite"></div>
        <canvas width="900" height="1180"></canvas>
        <button class="hit" aria-label="摸摸兔吉"></button></div>`;

      const mover = root.querySelector('.mover'), hit = root.querySelector('.hit'), bubble = root.querySelector('.bubble');
      const canvas = root.querySelector('canvas');
      const screen = canvas.getContext('2d');
      // 保留原始描邊，在離屏畫布繪製後逐級縮小，避免直接縮放漏取輪廓像素。
      const layer = (w, h) => {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        return c.getContext('2d');
      };
      const ctx = layer(900, 1180);
      const halves = [layer(450, 590), layer(225, 295)];
      function blit(target, source) {
        target.globalCompositeOperation = 'copy';
        target.imageSmoothingEnabled = true;
        target.imageSmoothingQuality = 'high';
        target.drawImage(source, 0, 0, target.canvas.width, target.canvas.height);
      }
      function present() {
        const w = Math.min(900, Math.round(canvas.getBoundingClientRect().width * window.devicePixelRatio));
        if (!w) return;
        const h = Math.round(w * 590 / 450);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w; canvas.height = h;
        }
        let source = ctx.canvas;
        for (const half of halves) {
          if (half.canvas.width < w) break;
          blit(half, source);
          source = half.canvas;
        }
        blit(screen, source);
      }
      const base = (this.getAttribute('assets') || 'assets/pet/').replace(/\/?$/, '/');
      const imgs = ['tuji-body.png', 'tuji-sparkle.png'].map(n => { const i = new Image(); i.src = base + n; return i; });
      const reduce = matchMedia('(prefers-reduced-motion: reduce)');

      let last = -10000, fly = -10000, tilt = 0, clicks = [];
      let lastInteract = performance.now();
      let mood = { name: null, until: 0 };
      let bubbleUntil = 0;

      const wake = () => { lastInteract = performance.now(); };
      this.emote = (name, ms = 1500) => { mood = { name, until: performance.now() + ms }; if (name !== 'sleepy') wake(); };
      this.say = (text, ms = 2400) => {
        bubble.textContent = text; bubble.classList.add('on');
        bubbleUntil = performance.now() + ms; wake();
      };

      hit.onpointermove = e => { const r = hit.getBoundingClientRect(); tilt = ((e.clientX - r.left) / r.width - .5) * .12; wake(); };
      hit.onpointerleave = () => tilt = 0;
      hit.onclick = () => {
        const now = performance.now();
        wake();
        if (now - fly < 3200) return;               // 飛行中不重複觸發
        last = now;
        clicks = clicks.filter(t => now - t < 1500); clicks.push(now);
        const flying = clicks.length >= 3;
        if (flying) { fly = now; clicks = []; this.emote('surprised', 700); }
        else this.emote('happy', 1200);
        this.dispatchEvent(new CustomEvent('pet:click', { detail: { count: clicks.length || 3, fly: flying }, bubbles: true }));
      };

      /* ---------- 散步 ---------- */
      const start = performance.now();
      let offset = 0, target = 0, prev = start, nextMove = start + 1500, dir = -1;
      const gait = ms => {
        const dt = Math.min(.05, (ms - prev) / 1000); prev = ms;
        const box = this.getBoundingClientRect(), w = box.width || 140;
        const mode = this.getAttribute('motion') || 'auto';
        const range = this.getAttribute('range') || '2';
        let lo = -box.left + 4, hi = innerWidth - box.right - 4;
        if (range !== 'screen') { const n = parseFloat(range) || 2; lo = Math.max(lo, -n * w); hi = Math.min(hi, n * w); }
        if (hi < lo) hi = lo = 0;
        const sleeping = currentMood(ms) === 'sleepy', flying = ms - fly < 3200;

        if (reduce.matches) { offset = 0; mover.style.transform = ''; return false; }
        if (mode === 'still' || mode === 'wave') target = 0;
        else if (!sleeping && !flying && ms >= nextMove && Math.abs(target - offset) < 1) {
          // 選一個新的目的地（至少走 1 個身寬）
          let t = lo + Math.random() * (hi - lo);
          if (Math.abs(t - offset) < w && hi - lo > 2 * w) t = offset + (t > offset ? w : -w) * 1.5;
          target = Math.max(lo, Math.min(hi, t));
        }
        target = Math.max(lo, Math.min(hi, target));
        offset = Math.max(lo, Math.min(hi, offset));
        const dist = target - offset;
        const moving = !flying && Math.abs(dist) > 1;
        if (moving) {
          dir = Math.sign(dist);
          offset += dir * Math.min(Math.abs(dist), dt * w * .5);
          if (Math.abs(target - offset) <= 1) nextMove = ms + (mode === 'walk' ? 600 + Math.random() * 900 : 3000 + Math.random() * 6000);
        }
        mover.style.transform = `translateX(${offset}px)`;
        return moving;
      };

      const currentMood = ms => {
        if (mood.name && ms < mood.until) return mood.name;
        if (ms - lastInteract > 40000) return 'sleepy';   // 40 秒沒互動 → 打瞌睡
        return null;
      };

      /* ---------- 身體（沿用原始元件） ---------- */
      const body = (walk, t, a, m) => {
        const phase = t * 8.6, step = Math.sin(phase);
        const wave = reduce.matches || m === 'sleepy' || m === 'sad' ? 0 : (a < 1.5 || this.getAttribute('motion') === 'wave' || (!walk && t % 5 < 1.9) ? 1 : 0);
        ctx.lineWidth = 6.3; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = 'black';
        for (const side of [-1, 1]) {
          ctx.save();
          const swing = side * step;
          ctx.translate(262 + side * 31 + (walk ? 13 * swing : 0), 439 - (walk ? 15 * Math.max(0, side * Math.cos(phase)) : 0));
          ctx.rotate(walk ? -.29 * swing : -side * .13);
          const shade = ctx.createLinearGradient(0, 14, 0, 55); shade.addColorStop(0, GOLD); shade.addColorStop(1, '#e9ad39');
          ctx.fillStyle = shade; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.bezierCurveTo(-12, 68, 11, 75, 16, 0); ctx.fill(); ctx.stroke(); ctx.restore();
        }
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 405, 332); ctx.clip(); ctx.drawImage(imgs[0], 0, 0, 405, 498); ctx.restore();
        ctx.beginPath(); ctx.moveTo(151.5, 331); ctx.bezierCurveTo(146, 391, 166, 431, 193, 441); ctx.bezierCurveTo(234, 459, 289, 461, 334, 441); ctx.bezierCurveTo(365, 426, 376, 380, 372, 331); ctx.fillStyle = GOLD; ctx.fill(); ctx.stroke();
        ctx.save(); ctx.beginPath(); ctx.ellipse(262, 342, 24, 22, 0, 0, 7); ctx.clip(); ctx.drawImage(imgs[0], 0, 0, 405, 498); ctx.restore();
        ctx.fillStyle = 'white'; ctx.beginPath(); ctx.moveTo(230, 443); ctx.bezierCurveTo(230, 377, 294, 377, 294, 443); ctx.bezierCurveTo(294, 462, 230, 462, 230, 443); ctx.fill();
        for (const side of [-1, 1]) {
          ctx.save(); ctx.translate(261 + side * 96, 347); ctx.scale(side, 1);
          const angle = walk ? -.25 + .67 * side * step : wave ? -.98 + .42 * Math.sin(t * 11 + side * .35) : (m === 'sleepy' ? .25 : m === 'sad' ? .42 + .04 * Math.sin(t * 1.5) : .09 * Math.sin(t * 3));
          ctx.rotate(angle);
          const shade = ctx.createLinearGradient(6, 0, 38, 37); shade.addColorStop(0, GOLD); shade.addColorStop(.59, GOLD); shade.addColorStop(1, '#efb546');
          ctx.fillStyle = shade; ctx.beginPath(); ctx.moveTo(9, -12); ctx.bezierCurveTo(21, 3, 50, 33, 39, 38); ctx.bezierCurveTo(31, 44, 10, 32, -4, 20); ctx.fill(); ctx.stroke(); ctx.restore();
        }
      };

      /* ---------- 表情 ---------- */
      const coverEyes = () => { ctx.fillStyle = GOLD; for (const u of EYES) { ctx.beginPath(); ctx.arc(u, EYE_Y, 12, 0, 7); ctx.fill(); } };
      const heartPath = (x, y, s) => {
        ctx.beginPath(); ctx.moveTo(x, y + s * .55);
        ctx.bezierCurveTo(x - s * 1.25, y - s * .2, x - s * .55, y - s * 1.1, x, y - s * .38);
        ctx.bezierCurveTo(x + s * .55, y - s * 1.1, x + s * 1.25, y - s * .2, x, y + s * .55);
      };
      const blush = alpha => {
        ctx.fillStyle = `rgba(255,110,130,${alpha})`;
        for (const [x, y] of CHEEKS) { ctx.beginPath(); ctx.ellipse(x, y, 17, 9, 0, 0, 7); ctx.fill(); }
      };
      const face = (m, t, a) => {
        ctx.strokeStyle = '#160e08'; ctx.lineCap = 'round';
        if (m === 'happy' || (!m && (t % 4.2 > 4.04 || a < .65))) {        // 開心瞇眼 / 眨眼
          coverEyes(); ctx.lineWidth = 4;
          for (const u of EYES) { ctx.beginPath(); ctx.moveTo(u - 8, EYE_Y + 2); ctx.quadraticCurveTo(u, EYE_Y - 9, u + 8, EYE_Y + 2); ctx.stroke(); }
          if (m === 'happy') blush(.45);
        } else if (m === 'love') {                                         // 愛心眼
          coverEyes();
          ctx.fillStyle = '#ef4f6a';
          const s = 16 * (1 + .12 * Math.sin(t * 12));
          for (const u of EYES) { heartPath(u, EYE_Y, s); ctx.fill(); }
          blush(.5);
        } else if (m === 'surprised') {                                    // 驚訝
          coverEyes(); ctx.fillStyle = '#160e08';
          for (const u of EYES) { ctx.beginPath(); ctx.ellipse(u, EYE_Y - 1, 8, 11, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(u + 3, EYE_Y - 5, 3, 0, 7); ctx.fill(); ctx.fillStyle = '#160e08'; }
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(262, 344, 9, 10, 0, 0, 7); ctx.fill();
          ctx.strokeStyle = '#160e08'; ctx.lineWidth = 3.5; ctx.stroke();
        } else if (m === 'sad') {                                          // 難過：八字眉、垂眼、小嘴往下、掉眼淚
          coverEyes();
          ctx.fillStyle = '#160e08';
          for (const u of EYES) {                                          // 眼睛：往下看的小圓眼＋亮點
            ctx.beginPath(); ctx.ellipse(u, EYE_Y + 3, 7, 8, 0, 0, 7); ctx.fill();
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(u + 2.5, EYE_Y, 2.4, 0, 7); ctx.fill(); ctx.fillStyle = '#160e08';
          }
          ctx.lineWidth = 4;                                               // 八字眉（內側往上）
          for (const u of EYES) { const s = u < 262 ? 1 : -1; ctx.beginPath(); ctx.moveTo(u - 11 * s, EYE_Y - 13); ctx.quadraticCurveTo(u - 2 * s, EYE_Y - 15, u + 9 * s, EYE_Y - 24); ctx.stroke(); }
          ctx.fillStyle = GOLD; ctx.beginPath(); ctx.ellipse(262, 342, 23, 21, 0, 0, 7); ctx.fill();   // 蓋掉原本的嘴
          ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(250, 349); ctx.quadraticCurveTo(262, 337, 274, 349); ctx.stroke();
          blush(.18);
          // 眼淚：從右眼滑下來，循環
          const p = (t * .55) % 1, tx = EYES[1] + 9, ty = EYE_Y + 8 + p * 34;
          ctx.globalAlpha = p < .8 ? 1 : (1 - p) / .2;
          ctx.fillStyle = '#7cc8ff'; ctx.strokeStyle = '#2f7fc4'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(tx, ty - 10); ctx.bezierCurveTo(tx + 7, ty - 1, tx + 7, ty + 7, tx, ty + 7); ctx.bezierCurveTo(tx - 7, ty + 7, tx - 7, ty - 1, tx, ty - 10); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(tx - 2, ty + 1, 1.8, 0, 7); ctx.fill();
          ctx.globalAlpha = 1;
        } else if (m === 'sleepy') {                                       // 打瞌睡
          coverEyes(); ctx.lineWidth = 4;
          for (const u of EYES) { ctx.beginPath(); ctx.moveTo(u - 9, EYE_Y - 1); ctx.quadraticCurveTo(u, EYE_Y + 6, u + 9, EYE_Y - 1); ctx.stroke(); }
          blush(.25);
        }
      };
      // 頭上的效果（不跟身體一起轉）
      const overlay = (m, t, a, ms) => {
        if (a < 1.1 && m !== 'surprised' && m !== 'sad') {
          ctx.globalAlpha = 1 - a / 1.1; ctx.fillStyle = '#ef6474'; heartPath(375, 170 - (reduce.matches ? 0 : 80 * a), 16); ctx.fill(); ctx.globalAlpha = 1;
        }
        if (m === 'love') {
          for (let i = 0; i < 3; i++) {
            const p = ((t * .7 + i / 3) % 1);
            ctx.globalAlpha = 1 - p; ctx.fillStyle = '#ef4f6a';
            heartPath(330 - i * 55 + 12 * Math.sin(t * 3 + i), 220 - p * 110, 10 + i * 2); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        if (m === 'surprised') {
          ctx.fillStyle = '#f38200'; ctx.strokeStyle = '#2b2e38'; ctx.lineWidth = 3;
          ctx.font = '900 64px sans-serif'; ctx.textAlign = 'center';
          ctx.strokeText('!', 380, 175); ctx.fillText('!', 380, 175); ctx.textAlign = 'start';
        }
        if (m === 'sad') {                                                // 頭上一朵小雨雲
          const cx = 368, cy = 182 + (reduce.matches ? 0 : 3 * Math.sin(t * 2));
          ctx.fillStyle = '#c9d3e6'; ctx.strokeStyle = '#5b6680'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(cx - 20, cy + 4, 14, Math.PI * .5, Math.PI * 1.5); ctx.arc(cx - 4, cy - 8, 17, Math.PI, Math.PI * 1.9); ctx.arc(cx + 18, cy + 2, 14, Math.PI * 1.3, Math.PI * .5); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#5aa9e6'; ctx.lineWidth = 3;
          for (let i = 0; i < 3; i++) { const p = ((t * 1.4 + i / 3) % 1); ctx.globalAlpha = 1 - p; const x = cx - 14 + i * 14, y = cy + 22 + p * 26; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 8); ctx.stroke(); }
          ctx.globalAlpha = 1;
        }
        if (m === 'sleepy') {
          ctx.fillStyle = '#6b7a99'; ctx.font = 'bold 34px sans-serif';
          for (let i = 0; i < 2; i++) {
            const p = ((t * .45 + i * .5) % 1);
            ctx.globalAlpha = Math.sin(Math.PI * p);
            ctx.fillText(i ? 'z' : 'Z', 350 + p * 40 + i * 10, 200 - p * 70);
          }
          ctx.globalAlpha = 1;
        }
      };

      const draw = ms => {
        const walk = gait(ms);
        if (!this.isConnected) return;
        const t = reduce.matches ? 0 : ms / 1000, a = (ms - last) / 1000, f = (ms - fly) / 3200;
        const m = currentMood(ms);
        const lift = f >= 0 && f < 1 ? Math.sin(Math.PI * f) ** 2 : 0, jump = a < .58 ? Math.sin(Math.PI * a / .58) : 0;
        const breath = m === 'sleepy' || m === 'sad' ? 1.6 : 2.6;
        ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, 450, 590);
        ctx.translate(-37, 22); ctx.save();
        ctx.fillStyle = '#54362520'; ctx.beginPath(); ctx.ellipse(263, 540, 102 - 36 * lift, 12, 0, 0, 7); ctx.fill();
        ctx.translate(0, 43 - (walk ? 5 * Math.abs(Math.cos(t * 8.6)) : 0) - (reduce.matches ? 0 : 53 * lift + 22 * jump + 3 * Math.sin(t * breath)));
        ctx.translate(261, 494);
        ctx.rotate(reduce.matches ? 0 : tilt + (walk ? .038 * Math.sin(t * 8.6) + .03 * dir : 0) + .013 * Math.sin(t * 2) + .06 * jump + (m === 'sleepy' ? .06 * Math.sin(t * 1.2) : 0) + (m === 'sad' ? .035 : 0));
        ctx.scale(1, 1 + .009 * Math.sin(t * breath)); ctx.translate(-261, -494);
        body(walk, t, a, m);
        face(m, t, a);
        ctx.globalAlpha = m === 'sleepy' || m === 'sad' ? .2 : .57 + .43 * Math.sin(t * 4); ctx.drawImage(imgs[1], 0, 0, 405, 498); ctx.globalAlpha = 1;
        ctx.restore();
        overlay(m, t, a, ms);
        present();

        // 對話泡泡：時間到收起，並避免超出畫面
        if (bubble.classList.contains('on')) {
          if (ms > bubbleUntil) bubble.classList.remove('on');
          else {
            const r = bubble.getBoundingClientRect(), cur = parseFloat(bubble.style.getPropertyValue('--dx')) || 0;
            const left0 = r.left - cur, right0 = r.right - cur;      // 不位移時的位置
            let dx = 0;
            if (left0 < 8) dx = 8 - left0;
            else if (right0 > innerWidth - 8) dx = innerWidth - 8 - right0;
            if (Math.abs(dx - cur) > .5) bubble.style.setProperty('--dx', dx + 'px');
          }
        }
        this.frame = requestAnimationFrame(draw);
      };
      this.draw = draw;
      Promise.all(imgs.map(i => i.decode())).then(() => draw(performance.now()), () => console.warn('[tuji-pet] 圖片載入失敗：', base));
    }
    disconnectedCallback() { cancelAnimationFrame(this.frame); }
  }
  customElements.define('tuji-pet', TujiPet);
})();
