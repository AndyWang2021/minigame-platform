// 幸運轉盤：消耗點數抽獎
Games.wheel = {
  id: 'wheel', name: '幸運轉盤', icon: '🎡', tags: ['new', 'hot'], cost: 20,
  bg: 'linear-gradient(135deg,#c2366a,#f5c451)',
  desc: '每轉一次 20 點，最高拿 300 點。',
  rule: '每轉一次扣 20 點，轉到的點數立即入帳。獎項：0、10、20、40、60、100、150、300 點。',
  mount(stage, api) {
    const prizes = [0, 10, 20, 40, 60, 100, 150, 300];
    const weights = [22, 22, 20, 14, 10, 7, 4, 1];   // 機率權重（加總 100）
    const colors = ['#8c7b62', '#ffb21e', '#f38200', '#ff7a3d', '#e2471f', '#12a37f', '#7c6cff', '#ffe600'];
    const SIZE = 360, R = SIZE / 2 - 6, seg = Math.PI * 2 / prizes.length;
    const cv = document.createElement('canvas');
    cv.width = cv.height = SIZE;
    const btn = document.createElement('button');
    btn.className = 'btn gold'; btn.textContent = `轉一次（-${this.cost} 點）`;
    stage.append(cv, btn);
    const ctx = cv.getContext('2d');
    let angle = 0, spinning = false, spins = 0, net = 0, raf;
    const hud = () => api.setHud(`已轉 <b>${spins}</b> 次　本局淨得 <b>${net >= 0 ? '+' : ''}${net}</b> 點`);
    hud();

    function draw() {
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.save(); ctx.translate(SIZE / 2, SIZE / 2); ctx.rotate(angle);
      prizes.forEach((p, i) => {
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, i * seg, (i + 1) * seg); ctx.closePath();
        ctx.fillStyle = colors[i]; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.save(); ctx.rotate(i * seg + seg / 2);
        ctx.fillStyle = i === 7 ? '#2a1d00' : '#fff'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'right';
        ctx.fillText(p, R - 18, 7); ctx.restore();
      });
      ctx.restore();
      ctx.beginPath(); ctx.arc(SIZE / 2, SIZE / 2, 28, 0, Math.PI * 2); ctx.fillStyle = '#2b2e38'; ctx.fill();
      ctx.fillStyle = '#f5c451'; ctx.font = '26px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('★', SIZE / 2, SIZE / 2 + 1);
      // 指針（上方）
      ctx.beginPath(); ctx.moveTo(SIZE / 2 - 14, 0); ctx.lineTo(SIZE / 2 + 14, 0); ctx.lineTo(SIZE / 2, 34); ctx.closePath();
      ctx.fillStyle = '#2b2e38'; ctx.fill();
    }
    function pick() {
      let r = Math.random() * 100;
      for (let i = 0; i < weights.length; i++) { if ((r -= weights[i]) < 0) return i; }
      return 0;
    }
    btn.onclick = () => {
      if (spinning) return;
      if (!api.spend(this.cost, '幸運轉盤 消耗')) return;
      api.react('surprised','轉呀轉！');
      spinning = true; btn.disabled = true; spins++; net -= this.cost; hud();
      const idx = pick();
      // 指針在正上方（-90°），讓 idx 扇區中心轉到那裡
      const targetMod = ((-Math.PI / 2 - (idx * seg + seg / 2)) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const curMod = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const from = angle, to = angle + (targetMod - curMod + Math.PI * 2) % (Math.PI * 2) + Math.PI * 2 * 5;
      const t0 = performance.now(), dur = 3800;
      const tick = now => {
        const t = Math.min(1, (now - t0) / dur);
        angle = from + (to - from) * (1 - Math.pow(1 - t, 4));
        draw();
        if (t < 1) { raf = requestAnimationFrame(tick); return; }
        spinning = false; btn.disabled = false;
        const win = prizes[idx];
        net += win; hud();
        if (!win) api.react('sad','差一點點！');
        if (win > 0) api.earn(win, `幸運轉盤 獲得`);
        api.toast(win > 0 ? `🎉 獲得 ${win} 點！` : '差一點！再試一次');
      };
      raf = requestAnimationFrame(tick);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }
};
