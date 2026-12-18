// 貪吃蛇：方向鍵 / WASD / 手機按鈕操作
Games.snake = {
  id: 'snake', name: '貪吃蛇', icon: '🐍', tags: ['new'],
  bg: 'linear-gradient(135deg,#0f4c5c,#3ddc97)',
  desc: '經典玩法，吃越多身體越長。',
  rule: '用方向鍵或 WASD 控制（手機可用下方按鈕）。撞牆或撞到自己就結束，每吃一個得 5 點。',
  mount(stage, api) {
    const N = 20, S = 20;
    const cv = document.createElement('canvas');
    cv.width = cv.height = N * S;
    const ctx = cv.getContext('2d');
    const pad = document.createElement('div');
    pad.className = 'pad';
    pad.innerHTML = '<span></span><button data-d="up">▲</button><span></span><button data-d="left">◀</button><button data-d="down">▼</button><button data-d="right">▶</button>';
    stage.append(cv, pad);

    let snake = [{ x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }];
    let dir = { x: 1, y: 0 }, next = dir, food = place(), eaten = 0, over = false;
    const dirs = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
    const keys = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
    function turn(name) { const d = dirs[name]; if (d && !(d.x === -dir.x && d.y === -dir.y)) next = d; }
    const onKey = e => { if (keys[e.code]) { e.preventDefault(); turn(keys[e.code]); } };
    window.addEventListener('keydown', onKey);
    pad.onclick = e => turn(e.target.dataset.d);

    function place() {
      let p; do { p = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) }; }
      while (snake.some(s => s.x === p.x && s.y === p.y));
      return p;
    }
    const hud = () => api.setHud(`吃到 <b>${eaten}</b>　長度 <b>${snake.length}</b>`);
    hud();
    function draw() {
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim() || '#2b2e38'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.font = `${S - 2}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🍎', food.x * S + S / 2, food.y * S + S / 2 + 1);
      snake.forEach((s, i) => {
        ctx.fillStyle = i === 0 ? '#f5c451' : `hsl(${150 + i * 3},65%,${55 - Math.min(i, 20)}%)`;
        ctx.beginPath(); ctx.roundRect(s.x * S + 1, s.y * S + 1, S - 2, S - 2, 5); ctx.fill();
      });
    }
    function step() {
      if (over) return;
      dir = next;
      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N || snake.some(s => s.x === head.x && s.y === head.y)) {
        over = true; clearInterval(loop);
        api.finish(`吃到 ${eaten} 個，長度 ${snake.length}`, eaten * 5);
        return;
      }
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        eaten++; food = place(); hud(); api.react('happy', '第 '+eaten+' 顆蘋果！');
        clearInterval(loop); loop = setInterval(step, Math.max(70, 140 - eaten * 3));
      } else snake.pop();
      draw();
    }
    draw();
    let loop = setInterval(step, 140);
    return () => { clearInterval(loop); window.removeEventListener('keydown', onKey); };
  }
};
