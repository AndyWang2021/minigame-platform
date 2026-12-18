// 甜甜快遞：按住往右、放開往左，載著甜點沿著彎彎曲曲的巧克力路一直開，掉出路面就結束
// 3D 畫面用 three.js（js/vendor/three.min.js，MIT 授權），所有物件都是程式組出來的，不需要模型檔
// file:// 無法使用 ES 模組，改用同版本的傳統腳本。
function loadDriftThree() {
  if (location.protocol !== 'file:') return import(new URL('js/vendor/three.min.js', document.baseURI).href);
  if (window.DriftThree) return Promise.resolve(window.DriftThree);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'js/vendor/three.file.min.js';
    script.onload = () => resolve(window.DriftThree);
    script.onerror = () => reject(new Error('無法讀取 ' + script.src));
    document.head.appendChild(script);
  });
}

Games.drift = {
  id: 'drift', name: '甜甜快遞', icon: '🚚', tags: ['new'],
  bg: 'linear-gradient(160deg,#7fe3c4,#3cb9a0)',
  desc: '按住轉彎的 3D 甩尾小車，載著甜點衝最遠！',
  rule: '按住畫面往右開，放開往左開，沿著巧克力路一直跑，掉出路面就結束。路上的糖果可以加分。每 10 分換 1 點，單局最多 80 點。',
  mount(stage, api) {
    stage.classList.add('full');
    stage.innerHTML = `<div class="dr-wrap"><canvas class="dr-cv"></canvas>
      <div class="dr-score" id="drScore">0</div>
      <div class="dr-best" id="drBest"></div>
      <div class="dr-tip" id="drTip">按住往右，放開往左</div>
      <div class="dr-load" id="drLoad">載入中…</div></div>`;
    const wrap = stage.querySelector('.dr-wrap'), cv = stage.querySelector('.dr-cv');
    const $score = stage.querySelector('#drScore'), $tip = stage.querySelector('#drTip'), $best = stage.querySelector('#drBest');
    const acct = Store.current()?.account || 'guest', BEST_KEY = 'mgp_drift_best_' + acct;
    let best = 0; try { best = +localStorage.getItem(BEST_KEY) || 0; } catch {}
    $best.textContent = best ? `最佳 ${best} 分` : '';
    const sfx = (n, a) => { if (typeof Match3Sfx !== 'undefined') Match3Sfx.play(n, a); };
    let cheered = false, alive = true, raf = 0, cleanupFns = [];

    loadDriftThree().then(T => {
      if (!alive) return;
      run(T);
      wrap.querySelector('#drLoad').remove();
    }).catch(err => {
      if (!alive) return;
      console.error(err);
      wrap.querySelector('#drLoad').textContent = /WebGL/i.test(err.message)
        ? '無法啟動 WebGL，請檢查瀏覽器的圖形加速設定'
        : '3D 畫面載入失敗，請確認 js/vendor 內的檔案完整';
    });

    function run(T) {
      /* ---------- 場景 ---------- */
      const renderer = new T.WebGLRenderer({ canvas: cv, antialias: true });
      renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
      const scene = new T.Scene();
      scene.background = new T.Color('#bff3e3');
      scene.fog = new T.Fog('#bff3e3', 26, 52);
      const camera = new T.PerspectiveCamera(42, 1, .1, 200);
      scene.add(new T.HemisphereLight('#ffffff', '#9fd8c3', 1.6));
      const sun = new T.DirectionalLight('#fff6e0', 2.2);
      sun.position.set(-8, 16, 6); sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0008; sun.shadow.normalBias = .04;
      Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 50 });
      scene.add(sun, sun.target);

      const mat = c => new T.MeshLambertMaterial({ color: c });
      const M = {
        ground: mat('#9fe6c8'), road: mat('#7a4a32'), edge: mat('#fff4e4'), dash: mat('#ffd36b'),
        body: mat('#ff7aa8'), cab: mat('#ffffff'), glass: mat('#9fd6ff'), wheel: mat('#3a2450'), hub: mat('#ffffff'),
        cake: mat('#fff0d6'), berry: mat('#ff4d6d'), cream: mat('#ffffff'),
        stick: mat('#ffffff'), candy: ['#ff6fa5', '#ffd23f', '#7ad0ff', '#b98cff', '#7ee08a'].map(mat)
      };
      const ground = new T.Mesh(new T.PlaneGeometry(160, 160), M.ground);
      ground.rotation.x = -Math.PI / 2; ground.position.y = -1; ground.receiveShadow = true; scene.add(ground);

      /* ---------- 小貨車（方塊＋圓柱組成） ---------- */
      const car = new T.Group(), body = new T.Group(); car.add(body);
      const box = (w, h, d, m, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; body.add(o); return o; };
      box(1.05, .34, 1.9, M.body, 0, .42, -.05);                       // 車身
      box(.98, .52, .7, M.cab, 0, .82, .55);                            // 駕駛座
      box(.92, .26, .05, M.glass, 0, .9, .91);                          // 擋風玻璃
      box(1.05, .1, 1.1, M.body, 0, .64, -.45);                         // 貨台
      for (const [x, z] of [[-.25, -.25], [.22, -.6], [-.2, -.75]]) {    // 貨台上的小蛋糕
        box(.36, .26, .36, M.cake, x, .82, z);
        const b = new T.Mesh(new T.SphereGeometry(.09, 10, 8), M.berry); b.position.set(x, 1.02, z); b.castShadow = true; body.add(b);
      }
      const wheelGeo = new T.CylinderGeometry(.22, .22, .18, 16); wheelGeo.rotateZ(Math.PI / 2);
      const wheels = [];
      for (const [x, z] of [[-.55, .55], [.55, .55], [-.55, -.6], [.55, -.6]]) {
        const w = new T.Mesh(wheelGeo, M.wheel); w.position.set(x, .24, z); w.castShadow = true; body.add(w); wheels.push(w);
      }
      scene.add(car);

      /* ---------- 路（一段段直線，轉角用圓盤補起來） ---------- */
      const W = 2.6;                     // 路寬
      const segs = [];                   // { a:{x,z}, b:{x,z}, mesh[] }
      const roadGroup = new T.Group(); scene.add(roadGroup);
      let dir = 1, tail = { x: 0, z: -9 }, segCount = 0;
      // 路是架高的平台（像蛋糕一樣有厚度），掉下去會落到草地上
      const RH = 1, discGeo = new T.CylinderGeometry(W / 2, W / 2, RH, 28), edgeDiscGeo = new T.CylinderGeometry(W / 2 + .14, W / 2 + .14, RH - .04, 28);
      const candies = [];
      const deco = [];
      function addSeg(len, d) {
        const ang = d * Math.PI / 4;     // 斜 45 度往左或往右
        const a = { ...tail }, b = { x: a.x + Math.sin(ang) * len, z: a.z + Math.cos(ang) * len };
        const g = new T.Group();
        const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
        const road = new T.Mesh(new T.BoxGeometry(W, RH, len), M.road);
        const edge = new T.Mesh(new T.BoxGeometry(W + .28, RH - .04, len), M.edge);
        for (const m of [road, edge]) { m.position.set(mid.x, m === road ? -RH / 2 : -RH / 2 - .02, mid.z); m.castShadow = true; m.rotation.y = ang; m.receiveShadow = true; g.add(m); }
        for (const [geo, m, y] of [[discGeo, M.road, -RH / 2], [edgeDiscGeo, M.edge, -RH / 2 - .02]]) { const c = new T.Mesh(geo, m); c.position.set(b.x, y, b.z); c.receiveShadow = true; g.add(c); }
        for (let t = .8; t < len - .5; t += 1.4) {                         // 中線虛線
          const dsh = new T.Mesh(new T.BoxGeometry(.14, .02, .6), M.dash);
          dsh.position.set(a.x + Math.sin(ang) * t, .01, a.z + Math.cos(ang) * t); dsh.rotation.y = ang; g.add(dsh);
        }
        roadGroup.add(g);
        const seg = { a, b, g, d }; segs.push(seg); segCount++;
        for (let i = deco.length - 1; i >= 0; i--) if (distSeg(deco[i].position.x, deco[i].position.z, seg) < W / 2 + .9) { scene.remove(deco[i]); deco.splice(i, 1); }   // 新路經過的裝飾拿掉
        // 路上的糖果（前幾段不放）
        if (segCount > 3 && Math.random() < .55) {
          const t = .3 + Math.random() * .5, off = (Math.random() - .5) * (W - 1.1);
          const px = a.x + Math.sin(ang) * len * t + Math.cos(ang) * off, pz = a.z + Math.cos(ang) * len * t - Math.sin(ang) * off;
          const c = new T.Mesh(new T.SphereGeometry(.26, 14, 10), M.candy[Math.floor(Math.random() * M.candy.length)]);
          c.position.set(px, .55, pz); c.castShadow = true; scene.add(c); candies.push(c);
        }
        // 路邊裝飾：棒棒糖和甜筒樹
        for (let k = 0; k < 3; k++) {
          const t = Math.random() * len, side = Math.random() < .5 ? -1 : 1, off = side * (W / 2 + 1.2 + Math.random() * 4);
          const px = a.x + Math.sin(ang) * t + Math.cos(ang) * off, pz = a.z + Math.cos(ang) * t - Math.sin(ang) * off;
          if (onRoad(px, pz, W / 2 + .9)) continue;
          const tree = new T.Group();
          if (Math.random() < .5) {
            const st = new T.Mesh(new T.CylinderGeometry(.07, .07, 1.4, 8), M.stick); st.position.y = .7;
            const top = new T.Mesh(new T.SphereGeometry(.55, 16, 12), M.candy[Math.floor(Math.random() * 5)]); top.position.y = 1.6; top.scale.z = .45;
            tree.add(st, top);
          } else {
            const cone = new T.Mesh(new T.ConeGeometry(.55, 1.5, 14), M.candy[Math.floor(Math.random() * 5)]); cone.position.y = .95;
            const ball = new T.Mesh(new T.SphereGeometry(.28, 12, 10), M.cream); ball.position.y = 1.75;
            tree.add(cone, ball);
          }
          tree.traverse(o => { if (o.isMesh) o.castShadow = true; });
          tree.position.set(px, 0, pz); scene.add(tree); deco.push(tree);
        }
        tail = b;
      }
      function nextSeg() {
        const len = segCount < 1 ? 8 : 2.5 + Math.random() * (segCount < 8 ? 5 : 7);
        addSeg(len, dir); dir = -dir;
      }
      // 點到線段的距離
      const distSeg = (px, pz, s) => {
        const ax = s.a.x, az = s.a.z, bx = s.b.x - ax, bz = s.b.z - az;
        const t = Math.max(0, Math.min(1, ((px - ax) * bx + (pz - az) * bz) / (bx * bx + bz * bz)));
        return Math.hypot(px - ax - bx * t, pz - az - bz * t);
      };
      function onRoad(px, pz, r = W / 2) { return segs.some(s => distSeg(px, pz, s) <= r); }
      // 起點：車子停在第一段路的開頭，後面補一塊圓盤
      { const c = new T.Mesh(discGeo, M.road), e = new T.Mesh(edgeDiscGeo, M.edge); c.position.set(0, -RH / 2, -9); e.position.set(0, -RH / 2 - .02, -9); c.receiveShadow = e.receiveShadow = true; roadGroup.add(c, e); }
      for (let i = 0; i < 14; i++) nextSeg();

      /* ---------- 操作 ---------- */
      let holding = false, started = false, over = false;
      const down = e => { if (over) return; if (e.type === 'keydown' && e.code !== 'Space' && e.code !== 'ArrowRight') return; holding = true; if (!started) { started = true; $tip.classList.add('hide'); } if (e.cancelable && e.type !== 'keydown') e.preventDefault(); };
      const up = e => { if (e.type === 'keyup' && e.code !== 'Space' && e.code !== 'ArrowRight') return; holding = false; };
      wrap.addEventListener('pointerdown', down); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      window.addEventListener('keydown', down); window.addEventListener('keyup', up);
      cleanupFns.push(() => { window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); });

      /* ---------- 大小 ---------- */
      function resize() {
        const w = wrap.clientWidth, h = wrap.clientHeight;
        renderer.setSize(w, h, false); camera.aspect = w / h;
        camera.fov = w < h ? 58 : 42; camera.updateProjectionMatrix();
      }
      resize(); window.addEventListener('resize', resize); cleanupFns.push(() => window.removeEventListener('resize', resize));

      /* ---------- 遊戲迴圈 ---------- */
      let x = 0, z = -9, heading = Math.PI / 4, yaw = Math.PI / 4, speed = 5.2, dist = 0, bonus = 0, vy = 0, y = 0, fallT = 0, last = performance.now();
      let segIdx = 0;
      const camPos = new T.Vector3(), look = new T.Vector3();
      const score = () => Math.floor(dist) + bonus;
      function frame(now) {
        if (!alive) return;
        const dt = Math.min(.05, (now - last) / 1000); last = now;
        if (started && !over) {
          speed = Math.min(12, speed + dt * .16);
          const target = holding ? Math.PI / 4 : -Math.PI / 4;           // 按住往右，放開往左
          const turn = 5.2 * dt;
          heading += Math.max(-turn, Math.min(turn, target - heading));
          x += Math.sin(heading) * speed * dt; z += Math.cos(heading) * speed * dt;
          dist += speed * dt * .5;
          if (!onRoad(x, z)) { over = true; fallT = 0; vy = 1.5; sfx('lose'); petSay('surprised', '哇啊——掉下去了！'); }
          // 吃糖果
          for (let i = candies.length - 1; i >= 0; i--) {
            const c = candies[i];
            if (Math.hypot(c.position.x - x, c.position.z - z) < .85) { scene.remove(c); candies.splice(i, 1); bonus += 10; sfx('pop', 3); pop('+10'); }
          }
          // 往前補路、收掉後面的路
          while (Math.hypot(tail.x - x, tail.z - z) < 40) nextSeg();
          while (segs.length && segs[0].b.z < z - 14 && segs.length > 20) { const s = segs.shift(); roadGroup.remove(s.g); s.g.traverse(o => o.geometry?.dispose()); }
          for (let i = deco.length - 1; i >= 0; i--) if (deco[i].position.z < z - 16) { scene.remove(deco[i]); deco.splice(i, 1); }
          for (let i = candies.length - 1; i >= 0; i--) if (candies[i].position.z < z - 16) { scene.remove(candies[i]); candies.splice(i, 1); }
          $score.textContent = score();
          if (!cheered && score() >= 10) { cheered = true; petSay('happy','穩穩的，繼續開！'); }
        } else if (over) {
          fallT += dt; vy -= 18 * dt; y = Math.max(-1, y + vy * dt); if (y <= -1) vy = 0;
          x += Math.sin(heading) * speed * dt * .6; z += Math.cos(heading) * speed * dt * .6;
          if (y > -1) { body.rotation.z += dt * 3 * (heading > 0 ? -1 : 1); body.rotation.x += dt * 2; }
          if (fallT > 1.4 && alive && !finished) end();
        }
        // 甩尾：車頭比實際方向多轉一點
        const slip = started && !over ? (holding ? 1 : -1) * Math.min(.35, Math.abs((holding ? Math.PI / 4 : -Math.PI / 4) - heading) * .9) : 0;
        yaw += ((heading + slip) - yaw) * Math.min(1, dt * 12);
        car.position.set(x, y, z); car.rotation.y = yaw;
        for (const w of wheels) w.rotation.x += speed * dt * (started && !over ? 4 : 0);
        for (const c of candies) { c.rotation.y += dt * 2; c.position.y = .55 + Math.sin(now / 300 + c.position.x) * .08; }
        // 鏡頭跟在後上方
        camPos.set(x + 5.5, 11, z - 8.5); camera.position.lerp(camPos, Math.min(1, dt * 4));
        look.set(x, 0, z + 3.5); camera.lookAt(look);
        sun.position.set(x - 8, 16, z + 6); sun.target.position.set(x, 0, z);
        ground.position.set(x, -1, z);
        renderer.render(scene, camera);
        raf = requestAnimationFrame(frame);
      }
      // 自動測試用：目前位置與所在路段的方向
      wrap._dbg = () => { let i = -1, bd = 1e9; segs.forEach((sg, k) => { const dd = distSeg(x, z, sg); if (sg.d && dd <= bd + .01) { bd = dd; i = k; } }); const s = segs[i]; return { x, z, over, score: score(), d: s ? s.d : 0, nd: segs[i + 1]?.d, bx: s?.b.x, bz: s?.b.z }; };
      camera.position.set(5.5, 11, -17.5);
      raf = requestAnimationFrame(frame);

      let finished = false;
      function end() {
        finished = true;
        const s = score(), pts = Math.min(80, Math.floor(s / 10)), isNew = s > best;
        if (isNew) { best = s; try { localStorage.setItem(BEST_KEY, String(s)); } catch {} }
        api.finish(`跑了 ${s} 分${isNew ? '（新紀錄！）' : `，最佳 ${best} 分`}`, pts);
      }
      function pop(text) {
        const el = document.createElement('div'); el.className = 'dr-pop'; el.textContent = text; wrap.appendChild(el);
        setTimeout(() => el.remove(), 900);
      }
      cleanupFns.push(() => { renderer.dispose(); scene.traverse(o => { o.geometry?.dispose(); }); });
    }
    function petSay(e, line) { if (typeof Pet !== 'undefined' && Pet.react) Pet.react(e, line, 1800); }

    return () => { alive = false; cancelAnimationFrame(raf); cleanupFns.forEach(f => f()); stage.classList.remove('full'); };
  }
};
