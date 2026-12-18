// 記憶翻牌：翻開兩張相同圖案即配對成功
Games.memory = {
  id: 'memory', name: '記憶翻牌', icon: '🃏', tags: ['hot'],
  bg: 'linear-gradient(135deg,#7c6cff,#ff6fae)',
  desc: '考驗記憶力，用最少步數配完 8 組圖案。',
  rule: '翻開兩張相同圖案即配對成功。步數越少點數越多：16 步內 100 點，之後每多 1 步少 4 點，最低 20 點。',
  mount(stage, api) {
    const icons = ['🌙', '⭐', '🌸', '🍀', '🔥', '💎', '🎵', '🐱'];
    const deck = [...icons, ...icons].sort(() => Math.random() - 0.5);
    let open = [], moves = 0, matched = 0, lock = false;
    const t0 = Date.now();
    const grid = document.createElement('div');
    grid.className = 'mem-grid';
    stage.appendChild(grid);
    const hud = () => api.setHud(`步數 <b>${moves}</b>　配對 <b>${matched}/8</b>`);
    hud();
    deck.forEach((icon, i) => {
      const b = document.createElement('button');
      b.className = 'mem-card'; b.textContent = icon;
      b.onclick = () => {
        if (lock || b.classList.contains('open') || b.classList.contains('done')) return;
        b.classList.add('open'); open.push(b);
        if (open.length < 2) return;
        moves++; lock = true;
        const [a, c] = open;
        if (a.textContent === c.textContent) {
          setTimeout(() => {
            a.classList.add('done'); c.classList.add('done'); open = []; lock = false; matched++; hud();
            if (matched < 8) api.react('love', matched === 7 ? '最後一對！' : '配對成功！');
            if (matched === 8) {
              const pts = Math.max(20, 100 - Math.max(0, moves - 16) * 4);
              const sec = Math.round((Date.now() - t0) / 1000);
              api.finish(`共 ${moves} 步、${sec} 秒完成`, pts);
            }
          }, 250);
        } else {
          setTimeout(() => { a.classList.remove('open'); c.classList.remove('open'); open = []; lock = false; hud(); }, 700);
        }
        hud();
      };
      grid.appendChild(b);
    });
    return () => {};
  }
};
