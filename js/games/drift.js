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
      scene.background = new T.Color('#fff1d9');
      scene.fog = new T.Fog('#fff1d9', 13, 30);
      const camera = new T.PerspectiveCamera(42, 1, .1, 200);
      scene.add(new T.HemisphereLight('#ffffff', '#9fd8c3', 1.6));
      const sun = new T.DirectionalLight('#fff6e0', 2.2);
      sun.position.set(-8, 16, 6); sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0008; sun.shadow.normalBias = .04;
      Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 50 });
      scene.add(sun, sun.target);

      const mat = c => new T.MeshLambertMaterial({ color: c });
      const M = {
        ground: mat('#96e0bc'), road: mat('#794044'), edge: mat('#fff4e4'), dash: mat('#ffd36b'),
        body: mat('#ff7aa8'), cab: mat('#ffffff'), glass: mat('#9fd6ff'), wheel: mat('#3a2450'), hub: mat('#ffffff'),
        cake: mat('#fff0d6'), berry: mat('#ff4d6d'), cream: mat('#ffffff'),
        stick: mat('#ffffff'), candy: ['#ff6fa5', '#ffd23f', '#7ad0ff', '#b98cff', '#7ee08a'].map(mat)
      };
      const ground = new T.Mesh(new T.PlaneGeometry(160, 160), M.ground);
      ground.rotation.x = -Math.PI / 2; ground.position.y = -1; ground.receiveShadow = true; scene.add(ground);

      const car = new T.Group(), body = new T.Group(); car.add(body);
      const sphere = new T.SphereGeometry(1,20,14);
      function part(parent,geo,m,x,y,z) {
        const o = new T.Mesh(geo,m);
        o.position.set(x,y,z); o.castShadow = true; parent.add(o); return o;
      }
      function oval(parent,m,x,y,z,w,h,d) {
        const o = part(parent,sphere,m,x,y,z); o.scale.set(w,h,d); return o;
      }
      // 將細分方盒的表面投影到圓角外殼
      function box(w,h,d,m,x,y,z,r=.07) {
        r = Math.min(r,w/2,h/2,d/2);
        const geo = new T.BoxGeometry(w,h,d,8,8,8);
        const {position:p,normal:n} = geo.attributes;
        const clamp = (v,l) => Math.max(r-l/2, Math.min(l/2-r,v));
        for(let i=0;i<p.count;i++){
          const a=p.getX(i), b=p.getY(i), c=p.getZ(i);
          const u=clamp(a,w), v=clamp(b,h), t=clamp(c,d);
          const q=new T.Vector3(a-u,b-v,c-t).normalize();
          p.setXYZ(i,u+r*q.x,v+r*q.y,t+r*q.z); n.setXYZ(i,q.x,q.y,q.z);
        }
        return part(body,geo,m,x,y,z);
      }
      const blue=mat('#2599ed'), sky=mat('#67dfff'), pane=mat('#20446b'), gold=mat('#ffb237');
      box(1.16,.43,2.05,blue,0,.45,0,.14);
      box(1.16,.94,.99,blue,0,.85,.56,.17);
      box(1.18,.52,.84,pane,0,1.05,.56,.16);
      box(1.23,.18,1.04,sky,0,1.32,.56,.09);
      box(.88,.09,.76,M.cream,0,1.41,.56);
      box(1.24,.15,1.12,gold,0,.7,-.5);
      box(1.23,.14,.16,M.cream,0,.29,-1.03);
      box(.4,.15,.05,gold,0,.47,-1.035);
      const wheels=[];
      for(const side of [-1,1]){
        box(.13,.5,.11,blue,side*.54,1.04,.32);
        box(.18,.23,.15,sky,side*.66,1,.77);
        box(.2,.16,.09,M.berry,side*.44,.49,-1.03);
        box(.09,.16,1.1,M.cake,side*.56,.83,-.5);
        for(const z of [-.64,.63]){
          const tire=part(body,new T.CylinderGeometry(.275,.275,.21,24),M.wheel,side*.545,.28,z);
          tire.geometry.rotateZ(Math.PI/2); wheels.push(tire);
          oval(tire,M.cream,side*.11,0,0,.045,.175,.175);
          oval(tire,gold,side*.15,0,0,.035,.095,.095);
        }
      }
      // 草莓杯子蛋糕
      part(body,new T.CylinderGeometry(.48,.36,.43,24),M.cake,0,.98,-.51);
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        oval(body,gold,.405*Math.cos(a),.99,-.51+.405*Math.sin(a),.056,.216,.056);
      }
      oval(body,M.body,0,1.26,-.51,.55,.2,.55);
      oval(body,M.body,-.045,1.44,-.51,.4,.19,.4);
      oval(body,M.cream,.02,1.58,-.51,.265,.16,.265);
      oval(body,M.berry,0,1.785,-.51,.16,.16,.16);
      oval(body,M.cream,.06,1.862,-.632,.035,.034,.025);
      scene.add(car);

      const mint=mat('#74cbaa'), lime=mat('#b9e786');
      const stick=new T.CylinderGeometry(.075,.075,1.7,10);
      const ring=new T.CylinderGeometry(.57,.57,.23,32);
      ring.rotateX(Math.PI/2);
      /* ---------- 路（一段段直線，轉角用圓盤補起來） ---------- */
      const W = 3.05;                     // 路寬
      const segs = [];                   // { a:{x,z}, b:{x,z}, mesh[] }
      const roadGroup = new T.Group(); scene.add(roadGroup);
      let dir = 1, tail = { x: 0, z: -9 }, segCount = 0;
      // 路是架高的平台（像蛋糕一樣有厚度），掉下去會落到草地上
      const RH = 1, discGeo = new T.CylinderGeometry(W / 2, W / 2, RH, 28), edgeDiscGeo = new T.CylinderGeometry(W / 2 + .14, W / 2 + .14, RH - .04, 28);
      const candyGeo = new T.SphereGeometry(.28,16,12);
      const candies = [];
      const deco = [];
      function addSeg(len, d) {
        const ang = -d * Math.PI / 4;     // 斜 45 度往左或往右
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
          const c = new T.Mesh(candyGeo, M.candy[Math.floor(Math.random() * M.candy.length)]);
          c.position.set(px, .55, pz); c.castShadow = true; scene.add(c); candies.push(c);
        }
        // 路邊裝飾：棒棒糖和甜筒樹
        for (let k = 0; k < 3; k++) {
          const t = Math.random() * len, side = Math.random() < .5 ? -1 : 1, off = side * (W / 2 + 1.2 + Math.random() * 4);
          const px = a.x + Math.sin(ang) * t + Math.cos(ang) * off, pz = a.z + Math.cos(ang) * t - Math.sin(ang) * off;
          if (onRoad(px, pz, W / 2 + .9)) continue;
          const tree = new T.Group();
          if (deco.some(o=>Math.hypot(o.position.x-px,o.position.z-pz)<2)) continue;
          const tint=M.candy[(segCount+k)%5];
          oval(tree,(k%2?mint:lime),0,0,0,1.18,.48,1);
          if(k===0){
            part(tree,stick,M.cake,0,1,0);
            part(tree,ring,tint,0,2,0);
            oval(tree,M.cream,0,2,-.116,.43,.43,.06);
            oval(tree,tint,0,2,-.165,.3,.3,.06);
            oval(tree,M.cream,0,2,-.214,.15,.15,.04);
            tree.rotation.z=side*.18;
          }else{
            oval(tree,tint,0,.46,0,.72,k===1?1.28:.53,.72);
            oval(tree,M.cream,0,k===1?1.54:.89,0,.44,.23,.44);
            oval(tree,M.berry,0,k===1?1.83:1.16,0,.145,.15,.145);
          }
          tree.position.set(px, -1, pz); scene.add(tree); deco.push(tree);
        }
        tail = b;
      }
      function nextSeg() {
        const len = segCount < 1 ? 8 : (segCount < 8 ? 4.6 : 3.4) + Math.random() * (segCount < 8 ? 2 : 6);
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

      // 沿道路兩側鋪設丘陵，與車道保持距離
      const meadow = [];
      let rowZ = -16;
      function fillMeadow(z) {
        while(rowZ < z+23) {
          const lane = segs.find(s=>s.b.z>=rowZ) || segs[segs.length-1];
          const center = lane.a.x-lane.d*Math.max(0,rowZ-lane.a.z);
          for(const side of [-1,1]){
            const px = center+side*(6.5+Math.random()*2);
            const mound = new T.Group();
            mound.position.set(px,-1,rowZ);
            oval(mound,side>0?lime:mint,0,-.52,0,2.9,1.35,2.4);
            oval(mound,mint,side*2,-.4,.5,2.6,2.1,2.2);
            oval(mound,lime,side*3,-.6,-2,2.4,1.7,2);
            if(side>0){
              part(mound,stick,M.cream,0,1.45,0);
              part(mound,ring,M.body,0,2.45,0);
              oval(mound,M.cream,0,2.45,-.12,.42,.42,.05);
              oval(mound,M.body,0,2.45,-.17,.28,.28,.05);
              oval(mound,M.cream,0,2.45,-.22,.13,.13,.04);
            }
            for(let i=0;i<4;i++){
              oval(mound,i%2?M.cake:M.cream,-side*(1+i*.37),.74-i*.11,-.55+i*.45,.13,.12,.13);
            }
            scene.add(mound); meadow.push(mound);
          }
          rowZ+=5;
        }
        while(meadow.length && meadow[0].position.z<z-10) scene.remove(meadow.shift());
      }
      fillMeadow(-9);

      /* ---------- 操作 ---------- */
      let holding = false, started = false, over = false;
      const down = e => { if (over || e.button > 0 || e.isPrimary === false) return; if (e.type === 'keydown' && e.code !== 'Space' && e.code !== 'ArrowRight') return; if(e.pointerId != null && wrap.hasPointerCapture(e.pointerId) === false && e.isTrusted) wrap.setPointerCapture(e.pointerId); holding = true; if (!started) { started = true; $tip.classList.add('hide'); } if (e.cancelable) e.preventDefault(); };
      const up = e => { if (e.isPrimary === false) return; if (e.type === 'keyup' && e.code !== 'Space' && e.code !== 'ArrowRight') return; holding = false; };
      window.addEventListener('blur', up); cleanupFns.push(()=>window.removeEventListener('blur',up)); wrap.addEventListener('pointerdown', down); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      window.addEventListener('keydown', down); window.addEventListener('keyup', up);
      cleanupFns.push(() => { window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); });

      /* ---------- 大小 ---------- */
      function resize() {
        const w = wrap.clientWidth, h = wrap.clientHeight;
        renderer.setSize(w, h, false); camera.aspect = w / h;
        camera.fov = Math.max(43, Math.min(85, 2*Math.atan(.455/camera.aspect)*180/Math.PI)); camera.updateProjectionMatrix();
      }
      resize(); window.addEventListener('resize', resize); cleanupFns.push(() => window.removeEventListener('resize', resize));

      /* ---------- 遊戲迴圈 ---------- */
      let x = 0, z = -9, heading = -Math.PI / 4, yaw = -Math.PI / 4, speed = 5.2, dist = 0, bonus = 0, vy = 0, y = 0, fallT = 0, last = performance.now();
      let segIdx = 0;
      const look = new T.Vector3();
      const score = () => Math.floor(dist) + bonus;
      function frame(now) {
        if (!alive) return;
        const dt = Math.min(.05, (now - last) / 1000); last = now;
        if (started && !over) {
          speed = Math.min(12, speed + dt * .16);
          heading = (holding ? -1 : 1) * Math.PI / 4;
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
          fillMeadow(z);
          while (segs.length && segs[0].b.z < z - 14 && segs.length > 20) { const s = segs.shift(); roadGroup.remove(s.g); s.g.traverse(o => { if(o.geometry && o.geometry!==discGeo && o.geometry!==edgeDiscGeo) o.geometry.dispose(); }); }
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
        // 行進方向即刻切換，車身保留慣性
        yaw += (heading-yaw)*(1-Math.exp(-19*dt));
        if(!over) body.rotation.z=(heading-yaw)*.11;
        car.position.set(x, y, z); car.rotation.y = yaw;
        for (const w of wheels) w.rotation.x += speed * dt * (started && !over ? 4 : 0);
        for (const c of candies) { c.rotation.y += dt * 2; c.position.y = .55 + Math.sin(now / 300 + c.position.x) * .08; }
        // 鏡頭跟在後上方
        camera.position.set(x,9.4,z-7.9);
        look.set(x,0,z+3.1); camera.lookAt(look);
        sun.position.set(x - 8, 16, z + 6); sun.target.position.set(x, 0, z);
        ground.position.set(x, -1, z);
        renderer.render(scene, camera);
        raf = requestAnimationFrame(frame);
      }
      // 自動測試用：目前位置與所在路段的方向
      wrap._dbg = () => { let i = -1, bd = 1e9; segs.forEach((sg, k) => { const dd = distSeg(x, z, sg); if (sg.d && dd <= bd + .01) { bd = dd; i = k; } }); const s = segs[i]; return { x, z, over, score: score(), d: s ? s.d : 0, nd: segs[i + 1]?.d, bx: s?.b.x, bz: s?.b.z }; };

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
      cleanupFns.push(() => { scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); sun.shadow.dispose(); renderer.dispose(); });
    }
    function petSay(e, line) { if (typeof Pet !== 'undefined' && Pet.react) Pet.react(e, line, 1800); }

    return () => { alive = false; cancelAnimationFrame(raf); cleanupFns.forEach(f => f()); stage.classList.remove('full'); };
  }
};
