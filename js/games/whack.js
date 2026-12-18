// 打地鼠：30 秒內打越多越好
Games.whack = {
  id: 'whack', name: '打地鼠', icon: '🐹', tags: ['hot'],
  bg: 'linear-gradient(135deg,#1f8a70,#f5c451)',
  desc: '30 秒限時，手速決勝負！',
  rule: '地鼠冒出來時點擊牠。限時 30 秒，每打中一隻得 3 點。越後面地鼠跑得越快。',
  mount(stage, api) {
    const grid = document.createElement('div');
    grid.className = 'mole-grid';
    stage.appendChild(grid);
    const holes = [];
    let hits = 0, left = 30, active = -1, timers = [];
    for (let i = 0; i < 9; i++) {
      const h = document.createElement('button');
      h.className = 'hole'; h.innerHTML = '<span>🐹</span>';
      h.onpointerdown = () => {
        if (i !== active) return;
        hits++; active = -1;
        if (hits === 1 || hits % 5 === 0) api.react('happy', hits === 1 ? '打中了！' : '已經打中 '+hits+' 隻！');
        h.classList.remove('up'); h.classList.add('hit');
        setTimeout(() => h.classList.remove('hit'), 200);
        hud();
      };
      grid.appendChild(h); holes.push(h);
    }
    const hud = () => api.setHud(`剩餘 <b>${left}</b> 秒　打中 <b>${hits}</b>`);
    hud();
    function pop() {
      if (left <= 0) return;
      holes.forEach(h => h.classList.remove('up'));
      let n; do { n = Math.floor(Math.random() * 9); } while (n === active);
      active = n; holes[n].classList.add('up');
      const speed = Math.max(420, 900 - (30 - left) * 18);
      timers.push(setTimeout(() => { if (active === n) { holes[n].classList.remove('up'); active = -1; } pop(); }, speed));
    }
    const clock = setInterval(() => {
      left--; hud();
      if (left <= 0) {
        clearInterval(clock); holes.forEach(h => h.classList.remove('up')); active = -1;
        api.finish(`打中 ${hits} 隻地鼠`, hits * 3);
      }
    }, 1000);
    pop();
    return () => { clearInterval(clock); timers.forEach(clearTimeout); };
  }
};
