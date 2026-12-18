// 路由與畫面（hash 路由）
// #/ 首頁、#/games 遊戲大廳、#/play/memory 遊戲、#/news 最新消息、#/forum 討論區、#/forum/new 發文、#/forum/3 文章
// #/shop 點數商城、#/member 會員中心、#/admin 帳號管理
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const view = () => $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n).toLocaleString('zh-TW');
const SOON = 2;   // 遊戲大廳「敬請期待」佔位卡數量
let cleanup = null;

/* ---------- 主題 ---------- */
const THEME_KEY = 'mgp_theme';
function applyTheme(id) {
  document.documentElement.dataset.theme = id;
  try { localStorage.setItem(THEME_KEY, id); } catch {}
  $$('.theme-menu button[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === id));
}
function buildThemeMenu() {
  $('#theme-menu').innerHTML = Themes.map(t => `<button data-t="${t.id}"><span class="swatch">${t.sw.map(c => `<i style="background:${c}"></i>`).join('')}</span>${esc(t.name)}</button>`).join('')
    + `<div class="menu-sep"></div><button id="pet-toggle"></button>`;
  $$('#theme-menu button[data-t]').forEach(b => b.onclick = () => { applyTheme(b.dataset.t); $('#theme-menu').classList.remove('open'); });
  const petLabel = () => $('#pet-toggle').innerHTML = `<span style="font-size:18px">🐰</span>兔吉：${Pet.enabled() ? '顯示中' : '已隱藏'}`;
  $('#pet-toggle').onclick = e => { e.stopPropagation(); Pet.set(!Pet.enabled()); petLabel(); };
  petLabel();
  $('#theme-btn').onclick = e => { e.stopPropagation(); $('#theme-menu').classList.toggle('open'); };
  document.addEventListener('click', () => $('#theme-menu').classList.remove('open'));
  applyTheme(document.documentElement.dataset.theme || 'sunny');
}

/* ---------- 共用元件 ---------- */
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2200);
}
const itemById = id => ShopItems.find(i => i.id === id);
function timeAgo(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return '剛剛';
  if (s < 3600) return `${Math.floor(s / 60)} 分鐘前`;
  if (s < 86400) return `${Math.floor(s / 3600)} 小時前`;
  return new Date(iso).toLocaleDateString('zh-TW');
}
function sectionHead(en, zh, link, linkText) {
  return `<div class="section-head"><div class="ttl-block"><small>${en}</small><h3>${zh}</h3></div>${link ? `<a href="${link}">${linkText} ›</a>` : ''}</div>`;
}

// 頭像（含頭像框）。equip 可傳入覆蓋（商城預覽用）
function avatar(acct, size = 40, equip) {
  const e = equip || Store.equipOf(acct);
  const icon = itemById(e.avatar)?.icon || esc((acct || '?')[0].toUpperCase());
  return `<span class="av ${e.frame || ''}" style="--s:${size}px"><span class="av-in">${icon}</span></span>`;
}
function titleBadge(acct, equip) {
  const e = equip || Store.equipOf(acct);
  const it = itemById(e.title);
  return it ? `<span class="ttl ${it.id}">${esc(it.label)}</span>` : '';
}
function nameCard(acct, opts = {}) {
  const e = opts.equip || Store.equipOf(acct);
  const st = Forum.statsOf(acct);
  return `<div class="namecard ${e.bg || ''}">${avatar(acct, opts.size || 56, e)}
    <div><div class="nm">${esc(acct)} ${titleBadge(acct, e)}</div>
    <div class="sub">${opts.sub ?? `發文 ${st.posts}・回覆 ${st.replies}`}</div></div></div>`;
}
const ICON_BACK = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
function gameCard(g) {
  const tag = g.tags.includes('new') ? '最新上市' : '熱門推薦';
  return `<a class="game-card" href="#/play/${g.id}">
    <div class="cover" style="background:${g.cover ? `url(${g.cover}) center/cover, ` : ''}${g.bg}"><span class="badge">${tag}</span>${g.cover ? '' : g.icon}</div>
    <div class="body"><h4>${esc(g.name)}</h4><p>${esc(g.desc)}</p>
    <div class="meta"><span>${g.cost ? `每次 ${g.cost} 點` : '免費遊玩'}</span><span>開始 ▸</span></div></div></a>`;
}
// 卡片牆用的遊戲卡：有封面圖的用圖，沒有的用漸層＋圖示；big = 佔 2×2
function gameTile(g, big = false) {
  const art = g.cover || ArcadeCovers[g.id];
  const tag = g.tags.includes('new') ? '最新上市' : '熱門推薦';
  return `<a class="tile ${big ? 'big' : ''}" href="#/play/${g.id}" style="--tbg:${g.bg}">
    <div class="tile-art" style="${art ? `background-image:url(${art})` : ''}">${art ? '' : g.icon}</div>
    <span class="tile-tag">${tag}</span>${g.cost ? `<span class="tile-pts">${g.cost} 點</span>` : ''}
    <div class="tile-name">${esc(g.name)}${big ? `<small>${esc(g.desc)}</small>` : ''}</div></a>`;
}
const soonTile = () => `<div class="tile soon"><div><span>🎮</span>更多遊戲<br><small>敬請期待</small></div></div>`;
const soonCard = () => `<div class="game-card soon"><div class="cover">🎮</div><div class="body"><h4>更多遊戲</h4><p>敬請期待</p></div></div>`;
const newsRow = n => `<a class="news-item" href="#/news/${n.id}"><span class="tag ${n.cat}">${NewsCats[n.cat]}</span>
  <span class="t">${esc(n.title)}</span><span class="d">${n.date}</span></a>`;
function postRow(p) {
  return `<a class="post-row" href="#/forum/${p.id}">${avatar(p.author, 42)}
    <div class="main"><div class="title">${p.pinned ? '<span class="tag pin">置頂</span>' : ''}<span class="tag">${Boards[p.board]}</span><span>${esc(p.title)}</span></div>
    <div class="info">${esc(p.author)} ${titleBadge(p.author)}<span>・${timeAgo(Forum.lastTime(p))}</span></div></div>
    <div class="stats"><b>${p.replies.length}</b>回覆</div><div class="stats"><b>${p.likes.length}</b>讚</div></a>`;
}
function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- 頁首 ---------- */
function renderHeader() {
  const u = Store.current();
  $('#user-box').innerHTML = u
    ? `<span class="points-chip" title="我的點數"><i class="coin"></i>${fmt(u.points)}</span>
       <a class="user-link" href="#/member" title="會員中心">${avatar(u.account, 34)}<span class="nm">${esc(u.account)}</span></a>
       <button class="btn ghost small" id="logout">登出</button>`
    : `<button class="btn gold small" id="login-open">👤 登入</button>`;
  $('#logout')?.addEventListener('click', () => { Store.logout(); toast('已登出'); location.hash = '#/'; });
  $('#login-open')?.addEventListener('click', () => openLogin());
  const r = location.hash.split('/')[1] || '';
  $$('.nav a').forEach(a => a.classList.toggle('active', a.dataset.r === r));
  $('#nav-admin').style.display = u?.role === 'admin' ? '' : 'none';
}

/* ---------- 登入視窗 ---------- */
let afterLogin = null;
function openLogin(then) {
  afterLogin = then || null;
  $('#login-err').textContent = '';
  $('#import-box').style.display = Store.source === 'none' ? '' : 'none';
  $('#login-modal').classList.add('on');
  setTimeout(() => $('#acct').focus(), 50);
}
const closeLogin = () => $('#login-modal').classList.remove('on');
function requireLogin(then) { if (Store.current()) return true; openLogin(then); return false; }

/* ---------- 頁面 ---------- */
const pages = {
  home() {
    const games = Object.values(Games).sort((a, b) => (b.cover ? 1 : 0) - (a.cover ? 1 : 0));   // 有封面圖的遊戲排前面
    const hot = Forum.list('all', 'hot').slice(0, 4);
    view().innerHTML = `
      <div class="carousel">
        ${Banners.map((b, i) => `<div class="slide ${i ? '' : 'on'} ${b.image ? 'has-img' : ''}" style="background:${b.image ? `url(${b.image}) center right/cover, ` : ''}${b.bg}">
          <div><h2>${esc(b.title)}</h2><p>${esc(b.text)}</p><a class="btn gold" href="${b.link}">${b.cta}</a></div>
          ${b.image ? '' : `<div class="art">${b.art}</div>`}</div>`).join('')}
        <div class="dots">${Banners.map((_, i) => `<i data-i="${i}" class="${i ? '' : 'on'}"></i>`).join('')}</div>
      </div>
      <section class="section">${sectionHead('Recommended Games', '推薦遊戲', '#/games', '查看所有遊戲')}
        <div class="tile-wall">${games.slice(0, 5).map((g, i) => gameTile(g, i === 0 && !!g.cover)).join('')}</div></section>
      <section class="section">${sectionHead('Latest News', '最新消息', '#/news', '更多消息')}
        <div class="list">${News.slice(0, 5).map(newsRow).join('')}</div></section>
      <section class="section">${sectionHead('Hot Topics', '熱門討論', '#/forum', '前往討論區')}
        <div class="list">${hot.map(postRow).join('')}</div></section>
      <section class="section">${sectionHead('Point Mall', '點數商城', '#/shop', '查看所有商品')}
        <div class="grid">${pickShowcase().map(shopCard).join('')}</div></section>`;
    bindShop();
    let cur = 0;
    const slides = $$('.slide'), dots = $$('.dots i');
    const go = i => { cur = i; slides.forEach((s, j) => s.classList.toggle('on', j === i)); dots.forEach((d, j) => d.classList.toggle('on', j === i)); };
    dots.forEach(d => d.onclick = () => go(+d.dataset.i));
    const timer = setInterval(() => go((cur + 1) % slides.length), 5000);
    return () => clearInterval(timer);
  },

  games() {
    const tabs = { all: 'ALL', new: '最新上市', hot: '熱門推薦' };
    view().innerHTML = `<section class="section">${sectionHead('Game Lobby', '遊戲大廳')}
      <div class="tabs">${Object.entries(tabs).map(([k, v], i) => `<button data-k="${k}" class="${i ? '' : 'on'}">${v}</button>`).join('')}</div>
      <div class="tile-wall" id="lobby"></div></section>`;
    const show = k => {
      const list = Object.values(Games).filter(g => k === 'all' || g.tags.includes(k)).sort((a, b) => (b.cover ? 1 : 0) - (a.cover ? 1 : 0));
      $('#lobby').innerHTML = list.map((g, i) => gameTile(g, i === 0 && !!g.cover)).join('') + (k === 'all' ? soonTile().repeat(SOON) : '');
      $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
    };
    $$('.tabs button').forEach(b => b.onclick = () => show(b.dataset.k));
    show('all');
  },

  news(id) {
    if (id) {
      const n = News.find(x => x.id === +id);
      if (!n) return pages.notfound();
      view().innerHTML = `<section class="section"><a class="back" href="#/news">‹ 返回最新消息</a>
        <div class="card article" style="margin-top:12px"><span class="tag ${n.cat}">${NewsCats[n.cat]}</span>
        <h1>${esc(n.title)}</h1><div style="color:var(--muted);font-size:13px">${n.date}</div>
        <div style="margin-top:20px;white-space:pre-line">${esc(n.body)}</div></div></section>`;
      return;
    }
    const tabs = { all: 'ALL', ...NewsCats };
    view().innerHTML = `<section class="section">${sectionHead('News', '最新消息')}
      <div class="tabs">${Object.entries(tabs).map(([k, v], i) => `<button data-k="${k}" class="${i ? '' : 'on'}">${v}</button>`).join('')}</div>
      <div class="list" id="nl"></div></section>`;
    const show = k => {
      const list = News.filter(n => k === 'all' || n.cat === k);
      $('#nl').innerHTML = list.length ? list.map(newsRow).join('') : '<div class="empty">目前沒有消息</div>';
      $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
    };
    $$('.tabs button').forEach(b => b.onclick = () => show(b.dataset.k));
    show('all');
  },

  /* ---------- 討論區 ---------- */
  forum(arg) {
    if (arg === 'new') return pages.forumNew();
    if (arg) return pages.forumPost(arg);
    const tabs = { all: '全部', ...Boards };
    let board = 'all', sort = 'new';
    const u = Store.current();
    const r = ForumRules;
    view().innerHTML = `<section class="section">${sectionHead('Community', '討論區')}
      <div class="forum-layout"><div>
        <div class="tabs">${Object.entries(tabs).map(([k, v]) => `<button data-k="${k}">${v}</button>`).join('')}
          <span class="spacer"></span>
          <select id="sort" class="input" style="width:auto;padding:6px 10px;font-size:14px"><option value="new">最新回應</option><option value="hot">最熱門</option></select></div>
        <div class="list" id="posts"></div></div>
      <aside style="display:flex;flex-direction:column;gap:16px">
        <a class="btn" href="#/forum/new" style="padding:12px">✏️ 發表文章</a>
        ${u ? nameCard(u.account) + `<a class="back" href="#/member" style="text-align:right;margin-top:-8px">更換裝扮 ›</a>` : `<div class="panel" style="text-align:center"><p style="margin-top:0">登入後即可發文、回覆</p><button class="btn gold" id="flogin">登入</button></div>`}
        <div class="panel rule-box"><h3 style="font-size:16px">🎁 討論區獎勵</h3><ul style="padding-left:18px;margin:0">
          <li>每天前 ${r.postDaily} 篇發文，每篇 +${r.postReward} 點</li>
          <li>每天前 ${r.replyDaily} 則回覆，每則 +${r.replyReward} 點</li>
          <li>商城的頭像、頭像框、稱號、名片背景會顯示在你的文章上</li></ul>
          ${u ? `<p style="margin:10px 0 0">今日已發文 ${Store.dailyCount('post')}/${r.postDaily}・回覆 ${Store.dailyCount('reply')}/${r.replyDaily}</p>` : ''}
          <a class="btn ghost small" href="#/shop" style="margin-top:12px">前往點數商城</a></div>
      </aside></div></section>`;
    $('#flogin')?.addEventListener('click', () => openLogin());
    const show = () => {
      const list = Forum.list(board, sort);
      $('#posts').innerHTML = list.length ? list.map(postRow).join('') : '<div class="empty">這個看板還沒有文章，來發第一篇吧！</div>';
      $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.k === board));
    };
    $$('.tabs button').forEach(b => b.onclick = () => { board = b.dataset.k; show(); });
    $('#sort').onchange = e => { sort = e.target.value; show(); };
    show();
  },

  forumNew() {
    if (!Store.current()) {
      view().innerHTML = `<div class="empty" style="padding:80px 0"><h2>請先登入</h2><button class="btn gold" id="lg">登入</button></div>`;
      $('#lg').onclick = () => openLogin(() => route());
      return;
    }
    const left = ForumRules.postDaily - Store.dailyCount('post');
    view().innerHTML = `<section class="section"><a class="back" href="#/forum">‹ 返回討論區</a>
      <div class="panel" style="margin-top:12px;max-width:760px"><h3>發表文章</h3>
      <form id="pf">
        <div class="form-row"><label>看板</label><select id="pb">${Object.entries(Boards).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
        <div class="form-row"><label>標題</label><input class="input" id="pt" maxlength="60" required placeholder="最多 60 字"></div>
        <div class="form-row"><label>內容</label><textarea id="pc" maxlength="2000" required placeholder="分享你的心得、攻略或建議…"></textarea></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <span style="color:var(--muted);font-size:13px">${left > 0 ? `今天還能獲得發文獎勵 ${left} 次（每篇 +${ForumRules.postReward} 點）` : '今天的發文獎勵已領完'}</span>
          <button class="btn">發佈</button></div>
      </form></div></section>`;
    $('#pf').onsubmit = e => {
      e.preventDefault();
      const title = $('#pt').value.trim(), body = $('#pc').value.trim();
      if (!title || !body) return toast('請填寫標題和內容');
      const res = Forum.createPost($('#pb').value, title, body);
      toast(res.pts ? `發文成功 +${res.pts} 點` : '發文成功');
      location.hash = `#/forum/${res.post.id}`;
    };
  },

  forumPost(id) {
    const p = Forum.get(id);
    if (!p) return pages.notfound();
    const u = Store.current();
    const isAdmin = u?.role === 'admin';
    const likeBtn = (likes, rid) => `<button class="like ${u && likes.includes(u.account) ? 'on' : ''}" data-like="${rid || ''}">♥ ${likes.length}</button>`;
    view().innerHTML = `<section class="section"><a class="back" href="#/forum">‹ 返回討論區</a>
      <div class="forum-layout" style="margin-top:12px"><div class="panel">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${p.pinned ? '<span class="tag pin">置頂</span>' : ''}<span class="tag">${Boards[p.board]}</span>
          <span style="color:var(--muted);font-size:13px">${new Date(p.time).toLocaleString('zh-TW', { hour12: false })}</span></div>
        <h1 style="margin:8px 0 14px;font-size:24px">${esc(p.title)}</h1>
        ${nameCard(p.author)}
        <div class="post-body">${esc(p.body)}</div>
        <div style="display:flex;gap:8px;align-items:center">${likeBtn(p.likes)}
          ${isAdmin ? `<span style="flex:1"></span><button class="btn ghost small" id="pin">${p.pinned ? '取消置頂' : '置頂'}</button><button class="btn danger small" id="del">刪除文章</button>` : ''}</div>
        <h3 style="margin:26px 0 0;font-size:17px">回覆（${p.replies.length}）</h3>
        ${p.replies.map((r, i) => `<div class="reply">${avatar(r.author, 40)}<div style="flex:1;min-width:0">
          <div class="who"><b>${esc(r.author)}</b>${titleBadge(r.author)}<span style="color:var(--muted);font-size:12px">B${i + 1}・${timeAgo(r.time)}</span></div>
          <div class="txt">${esc(r.body)}</div>
          <div style="margin-top:6px;display:flex;gap:8px">${likeBtn(r.likes, r.id)}${isAdmin || u?.account === r.author ? `<button class="btn danger small" data-delr="${r.id}">刪除</button>` : ''}</div>
          </div></div>`).join('') || '<div class="empty">還沒有人回覆</div>'}
        <form id="rf" style="margin-top:16px;border-top:1px solid var(--line);padding-top:16px">
          ${u ? `<div style="display:flex;gap:12px">${avatar(u.account, 40)}<div style="flex:1"><textarea id="rc" maxlength="1000" style="min-height:90px" placeholder="留下你的回覆…"></textarea>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:8px;flex-wrap:wrap"><span style="color:var(--muted);font-size:13px">今日回覆獎勵 ${Store.dailyCount('reply')}/${ForumRules.replyDaily}</span><button class="btn">送出回覆</button></div></div></div>`
            : `<div style="text-align:center"><button type="button" class="btn gold" id="rlogin">登入後回覆</button></div>`}
        </form></div>
      <aside>${nameCard(p.author, { size: 64 })}</aside></div></section>`;

    $$('[data-like]').forEach(b => b.onclick = () => { if (!requireLogin()) return; Forum.toggleLike(p.id, b.dataset.like); route(); });
    $('#rlogin')?.addEventListener('click', () => openLogin(() => route()));
    $('#rf').onsubmit = e => {
      e.preventDefault();
      const body = $('#rc')?.value.trim(); if (!body) return;
      const res = Forum.reply(p.id, body);
      toast(res.pts ? `回覆成功 +${res.pts} 點` : '回覆成功'); route();
    };
    $('#del')?.addEventListener('click', () => { if (confirm('確定刪除這篇文章？')) { Forum.remove(p.id); toast('已刪除'); location.hash = '#/forum'; } });
    $('#pin')?.addEventListener('click', () => { Forum.togglePin(p.id); route(); });
    $$('[data-delr]').forEach(b => b.onclick = () => { if (confirm('確定刪除這則回覆？')) { Forum.remove(p.id, b.dataset.delr); route(); } });
  },

  play(id) {
    const g = Games[id];
    if (!g) return pages.notfound();
    const windowed = id !== 'candy';
    const anchor = view().querySelector('a[href="#/play/'+id+'"]');
    const returnTo = anchor && view().querySelector('.carousel') ? '#/' : '#/games';
    const scrollY = window.scrollY;
    if (windowed && !anchor) pages.games();
    const blocked = windowed ? $$('.header, #view, .side-tab, .footer').filter(el => !el.inert) : [];
    blocked.forEach(el => el.inert = true);
    document.body.classList.toggle('mini-on', windowed);
    const host = windowed ? document.createElement('div') : view();
    if (windowed) {
      host.className = 'mini-shade';
      host.setAttribute('role','dialog');
      host.setAttribute('aria-label',g.name);
      document.body.appendChild(host);
    }
    document.body.classList.add('arcade-on');
    host.innerHTML = `<div class="arcade" data-game="${g.id}" style="--gbg:${g.bg}">
      <div class="arcade-bar"><button class="round-btn" id="arcBack" title="返回遊戲大廳" aria-label="返回">${ICON_BACK}</button>
        <span class="arc-pts" id="arcPts"></span></div>
      <div class="stage" id="stage"></div></div>`;
    const stage = $('#stage');
    let stop = null, backFn = null, finished, closed = false;
    const exit = () => { location.hash = returnTo; };
    const escape = e => {
      if (e.key !== 'Escape' || $('#login-modal').classList.contains('on')) return;
      if (host.classList.contains('expanded')) host.querySelector('.mini-expand').click();
      else exit();
    };
    if (windowed) {
      const close = $('#arcBack');
      close.textContent = '×';
      close.title = '關閉遊戲';
      close.setAttribute('aria-label',close.title);
      const expand = document.createElement('button');
      expand.className = 'round-btn mini-expand';
      const label = big => {
        expand.textContent = big ? '↙' : '⛶';
        expand.title = big ? '還原視窗' : '放大遊戲';
        expand.setAttribute('aria-label',expand.title);
        expand.setAttribute('aria-pressed',String(big));
      };
      label(false);
      expand.onclick = () => {
        label(host.classList.toggle('expanded'));
        window.dispatchEvent(new Event('resize'));
      };
      close.before(expand);
      window.addEventListener('keydown',escape);
    }
    $('#arcBack').onclick = () => { if (backFn) backFn(); else exit(); };
    const showPts = () => { const el = $('#arcPts'); if (!el) return; const u = Store.current(); el.innerHTML = u ? `<i class="coin"></i>${u.points.toLocaleString()}` : ''; el.hidden = !u || !!g.ownBar; };
    window.addEventListener('points:change', showPts); showPts();
    const startScreen = (result) => {
      if (closed) return;
      stop?.(); stop = null; backFn = null;
      const title = g.logo ? `<img class="arc-logo" src="${g.logo}" alt="${esc(g.name)}">` : `<div class="ico">${g.icon}</div><h1 class="arc-title">${esc(g.name)}</h1>`;
      stage.innerHTML = `<div class="start-screen">${result || title}
        <p class="rule">${esc(g.rule)}</p>
        <button class="play-btn" id="go">${result ? '再玩一次' : '開始'}</button></div>`;
      g.decorateStart?.(stage);
      if (windowed) {
        const icon = stage.querySelector('.ico');
        if (!result && ArcadeCovers[id]) icon.innerHTML = '<img class="mini-cover" alt="" src="'+ArcadeCovers[id]+'">';
        stage.scrollTop = 0;
        $('#go').focus({preventScroll:true});
      }
      $('#go').onclick = () => {
        if (!requireLogin(() => location.hash === `#/play/${id}` && $('#go')?.click())) return;
        stage.innerHTML = '<div class="hud" id="hud"></div>';
        Store.countPlay();
        stop = g.mount(stage, api);
        if (windowed) api.react('happy', ({
          memory:'找出相同的兩張牌！', whack:'地鼠出來囉！', snake:'快去吃蘋果！',
          wheel:'祝你好手氣！', drift:'轉彎時要小心喔！'
        })[id]);
      };
    };
    const api = {
      react: (face,line) => { if (!closed) Pet.react(face,line,1600); },
      setHud: html => { if (closed) return; const h = $('#hud'); if (h) h.innerHTML = html; },
      // 遊戲可以改左上角返回鍵要做什麼（例如回關卡地圖）；傳 null 恢復成回遊戲大廳
      setBack: fn => { backFn = fn || null; },
      earn: (p, reason) => Store.addPoints(p, reason || `${g.name} 獲得`),
      spend: (p, reason) => {
        if (Store.addPoints(-p, reason || `${g.name} 消耗`)) return true;
        toast('點數不足'); return false;
      },
      toast,
      finish: (summary, points) => {
        if (closed) return;
        if (!points) api.react('sad','差一點！再來一次吧！');
        if (points > 0) Store.addPoints(points, `${g.name}：${summary}`);
        finished = setTimeout(() => startScreen(`<div class="ico">🏆</div><h1 class="arc-title">遊戲結束</h1>
          <p class="arc-sum">${esc(summary)}</p><p class="arc-earn">+${points} 點</p>`), 400);
      }
    };
    startScreen();
    return () => {
      closed = true;
      clearTimeout(finished);
      stop?.();
      window.removeEventListener('keydown',escape);
      window.removeEventListener('points:change',showPts);
      if (windowed) {
        host.remove();
        blocked.forEach(el => el.inert = false);
        if (location.hash === returnTo && anchor) requestAnimationFrame(() => window.scrollTo(0,scrollY));
      }
      document.body.classList.remove('arcade-on','mini-on');
    };
  },

  shop() {
    const tabs = { all: '全部', ...SlotNames };
    view().innerHTML = `<section class="section">${sectionHead('Point Mall', '點數商城')}
      <div class="shop-intro">
        ${nameCard(Store.current()?.account || '訪客', {sub:'目前名片', size:54})}
        <div><b>打造你的討論區名片</b><p>先試戴喜歡的道具，兌換後到<a href="#/member">我的裝扮</a>切換。</p></div>
      </div>
      <div class="tabs">${Object.entries(tabs).map(([k, v]) => `<button data-k="${k}">${v}</button>`).join('')}</div>
      <div class="grid" id="items"></div></section>`;
    const show = k => {
      $('#items').innerHTML = ShopItems.filter(i => k === 'all' || i.slot === k).map(shopCard).join('');
      $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
      bindShop();
    };
    $$('.tabs button').forEach(b => b.onclick = () => show(b.dataset.k));
    show(Object.hasOwn(tabs, location.hash.split('/')[2]) ? location.hash.split('/')[2] : 'all');
  },

  member() {
    const u = Store.current();
    if (!u) {
      view().innerHTML = `<div class="empty" style="padding:80px 0"><h2>請先登入</h2><button class="btn gold" id="lg">登入</button></div>`;
      $('#lg').onclick = () => openLogin(() => route());
      return;
    }
    const can = Store.canCheckin();
    const mine = Store.myItems(), eq = Store.equipOf(u.account);
    const ownEq = (Store.current().equip) || {};
    view().innerHTML = `<section class="section">${sectionHead('Member Center', '會員中心')}
      <div class="member-top">
        <div class="panel player-card">${nameCard(u.account, {size:72, sub:u.role === 'admin' ? '管理員' : '玩家'})}
          <div class="player-stats">
            <div>目前點數<strong><i class="coin"></i>${fmt(u.points)}</strong></div>
            <div>累計遊玩<strong>${fmt(u.plays)}</strong></div>
            <div>擁有道具<strong>${mine.length}</strong></div>
          </div>
        </div>
        <div class="panel daily-reward">
          <div class="reward-icon" aria-hidden="true">${can ? '🎁' : '✓'}</div>
          <div><b>每日簽到</b><p>${can ? '每天可領 50 點' : '明天再來領取獎勵'}</p></div>
          <button class="btn gold" id="checkin" ${can ? '' : 'disabled'}>${can ? '簽到領 50 點' : '今天已簽到'}</button></div>
      </div>
      <div class="panel wardrobe"><h3>我的裝扮</h3>
        <p style="color:var(--muted);font-size:14px;margin-top:-6px">點一下裝備，再點一次卸下。裝扮會顯示在討論區的文章與回覆。</p>
        <div class="closet">${Object.entries(SlotNames).map(([slot, nm]) => {
          const items = ShopItems.filter(i => i.slot === slot && mine.includes(i.id));
          return `<div class="inv-slot"><h4>${nm}</h4><div class="inv-items">${items.length ? items.map(i =>
            `<button class="inv-item ${ownEq[slot] === i.id ? 'on' : ''}" data-slot="${slot}" data-id="${i.id}">${itemPreviewSmall(i)}${esc(i.label || i.name)}</button>`).join('')
            : `<a class="find-item" href="#/shop/${slot}">＋ 挑選${nm} ›</a>`}</div></div>`;
        }).join('')}
        </div>
        ${!Object.values(ownEq).some(Boolean) && Object.values(eq).some(Boolean) ? '<p style="color:var(--muted);font-size:13px">目前顯示的是這個 DEMO 帳號的預設裝扮，裝備任一自己的道具後就會換成你的設定。</p>' : ''}
      </div>
      <div class="panel ledger"><h3>點數紀錄</h3>
        ${u.history.length ? `<table><tr><th>時間</th><th>內容</th><th>變動</th><th>餘額</th></tr>
          ${u.history.slice(0, 50).map(h => `<tr><td>${new Date(h.time).toLocaleString('zh-TW', { hour12: false })}</td><td>${esc(h.reason)}</td>
          <td class="${h.delta >= 0 ? 'plus' : 'minus'}">${h.delta >= 0 ? '+' : ''}${h.delta}</td><td>${fmt(h.balance)}</td></tr>`).join('')}</table>`
          : '<div class="empty">還沒有點數紀錄，去玩遊戲吧！</div>'}</div></section>`;
    $('#checkin').onclick = () => { if (Store.checkin(50)) { toast('簽到成功 +50 點'); route(); } };
    $$('.inv-item').forEach(b => b.onclick = () => { Store.toggleEquip(b.dataset.slot, b.dataset.id); route(); });
  },

  admin() {
    const u = Store.current();
    if (u?.role !== 'admin') return pages.notfound();
    const users = Store.allUsers();
    view().innerHTML = `<section class="section">${sectionHead('Admin', '帳號點數管理')}
      <p style="color:var(--muted);margin-top:-6px">帳號來源：${Store.source === 'file' ? 'data/accounts.csv' : '手動匯入的清單'}。
      點數、道具與討論區文章都存在這台電腦的瀏覽器中，換電腦或清除瀏覽資料會重置。</p>
      <div class="toolbar">
        <button class="btn" id="ex1">匯出帳號點數 CSV</button>
        <button class="btn ghost" id="ex2">匯出點數紀錄 CSV</button>
        <button class="btn ghost" id="ex3">匯出討論區 CSV</button>
        <button class="btn ghost" id="adj">調整點數</button>
        <button class="btn danger" id="rst">重置所有點數與道具</button>
        <button class="btn danger" id="rstf">重置討論區</button>
      </div>
      <div class="panel" style="overflow-x:auto"><table><tr><th>帳號</th><th>身分</th><th>初始點數</th><th>目前點數</th><th>遊玩次數</th><th>發文/回覆</th><th>最後異動</th></tr>
        ${users.map(x => { const st = Forum.statsOf(x.account); return `<tr><td>${avatar(x.account, 28)} ${esc(x.account)}</td><td>${x.role}</td><td>${fmt(x.initPoints)}</td>
        <td style="color:var(--primary);font-weight:800">${fmt(x.points)}</td><td>${x.plays}</td><td>${st.posts} / ${st.replies}</td>
        <td>${x.lastActive ? new Date(x.lastActive).toLocaleString('zh-TW', { hour12: false }) : '-'}</td></tr>`; }).join('')}</table></div></section>${m3StatsHTML()}`;
    $('#ex1').onclick = () => download('accounts.csv', Store.exportCSV());
    $('#ex2').onclick = () => download('points_history.csv', Store.exportHistoryCSV());
    $('#ex3').onclick = () => download('forum_posts.csv', Forum.exportCSV());
    $('#adj').onclick = () => {
      const acct = prompt('要調整的帳號：'); if (!acct) return;
      if (!Store.isAccount(acct)) return toast('查無此帳號');
      const d = parseInt(prompt('調整點數（正數加點、負數扣點）：'), 10); if (!d) return;
      Store.addPoints(d, '管理員調整', acct) ? toast('已調整') : toast('點數不足，無法扣點'); route();
    };
    $('#rst').onclick = () => { if (confirm('確定把所有帳號的點數、道具重置回初始狀態？')) { Store.resetAll(); toast('已重置'); route(); } };
    if (typeof Match3PlayLog !== 'undefined') {
      $('#m3s1').onclick = () => download('candy_level_summary.csv', Match3PlayLog.summaryCSV());
      $('#m3s2').onclick = () => download('candy_play_log.csv', Match3PlayLog.rawCSV());
      $('#m3s3').onclick = () => { if (confirm('確定清除這台電腦上所有甜心消消樂試玩紀錄？')) { Match3PlayLog.clear(); toast('已清除試玩紀錄'); route(); } };
    }
    $('#rstf').onclick = () => { if (confirm('確定清除所有新文章，回到預設範例文章？')) { Forum.reset(); toast('討論區已重置'); route(); } };
  },

  notfound() { view().innerHTML = `<div class="empty" style="padding:80px 0"><h2>找不到頁面</h2><a class="btn" href="#/">回首頁</a></div>`; }
};

/* ---------- 甜心消消樂試玩紀錄（帳號管理頁） ---------- */
function m3StatsHTML() {
  if (typeof Match3PlayLog === 'undefined') return '';
  const rows = Match3PlayLog.summary(), total = rows.reduce((a, r) => a + r.plays, 0);
  const rate = r => r.winRate == null ? '-' : `<span class="m3rate ${r.winRate < 40 ? 'bad' : r.winRate < 60 ? 'mid' : 'ok'}">${r.winRate}%</span>`;
  return `<section class="section">${sectionHead('Playtest', '甜心消消樂試玩紀錄')}
    <p style="color:var(--muted);margin-top:-6px">每玩一局記一筆，存在這台電腦的瀏覽器裡。找同事試玩時，請在同一台電腦玩，或各自匯出後再合併。
    過關率低於 40% 標紅、低於 60% 標黃，可以優先檢查那幾關。目前共 ${fmt(total)} 局。</p>
    <div class="toolbar"><button class="btn" id="m3s1">匯出關卡統計 CSV</button><button class="btn ghost" id="m3s2">匯出每局明細 CSV</button><button class="btn danger" id="m3s3">清除試玩紀錄</button></div>
    <div class="panel" style="overflow-x:auto">${rows.length ? `<table><tr><th>關卡</th><th>目標</th><th>步數</th><th>玩家</th><th>局數</th><th>過關／失敗／離開</th><th>過關率</th><th>過關時剩餘步數</th><th>失敗時目標完成</th><th>平均每局</th><th>用道具／續關</th><th>★／★★／★★★</th></tr>
      ${rows.map(r => `<tr><td><b>${r.lv}</b></td><td>${r.goal}</td><td>${r.moves}</td><td>${r.players}</td><td>${r.plays}</td><td>${r.win}／${r.lose}／${r.quit}</td><td>${rate(r)}</td>
      <td>${r.avgLeft ?? '-'}</td><td>${r.loseDone == null ? '-' : r.loseDone + '%'}</td><td>${r.avgSec} 秒</td><td>${r.helped} 局${r.cont ? `（續 ${r.cont} 次）` : ''}</td><td>${r.stars.join('／')}</td></tr>`).join('')}</table>`
      : '<div class="empty" style="padding:24px 0">還沒有人玩過甜心消消樂。</div>'}</div></section>`;
}

/* ---------- 商城卡片 ---------- */
function itemPreview(it) {
  const acct = Store.current()?.account || 'A';
  if (it.slot === 'avatar') return avatar(acct, 72, { avatar: it.id });
  if (it.slot === 'frame') return avatar(acct, 72, { frame: it.id, avatar: Store.equipOf(acct).avatar });
  if (it.slot === 'title') return `<span class="ttl ${it.id}" style="font-size:16px;padding:4px 14px">${esc(it.label)}</span>`;
  return nameCard(acct, { equip: { ...Store.equipOf(acct), bg: it.id }, size: 40, sub: '名片預覽' });
}
function itemPreviewSmall(it) {
  if (it.slot === 'avatar') return `<span style="font-size:20px">${it.icon}</span>`;
  if (it.slot === 'frame') return avatar('', 26, { frame: it.id, avatar: Store.equipOf(Store.current().account).avatar });
  if (it.slot === 'title') return `<span class="ttl ${it.id}">${esc(it.label)}</span>`;
  return `<span class="namecard ${it.id}" style="width:28px;height:20px;padding:0;border-radius:5px"></span>`;
}
function shopCard(it) {
  const owned = Store.owns(it.id);
  return `<div class="shop-card"><button class="preview" data-fit="${it.id}" aria-label="試戴${esc(it.name)}">${itemPreview(it)}<span class="try-label">試戴</span></button>
    <span class="slot">${SlotNames[it.slot]}</span><b>${esc(it.name)}</b>
    <div class="price">${fmt(it.price)} 點</div>
    ${owned ? '<a href="#/member" class="owned">✓ 已擁有</a>' : `<button class="btn small" data-buy="${it.id}">兌換</button>`}</div>`;
}
function pickShowcase() { return ['av-fox', 'fr-gold', 'ti-forum', 'bg-night'].map(itemById); }
function bindShop() {
  $$('[data-fit]').forEach(btn => btn.onclick = () => {
    const it = itemById(btn.dataset.fit);
    const acct = Store.current()?.account || '訪客';
    const dialog = document.createElement('dialog');
    dialog.className = 'fitting';
    dialog.setAttribute('aria-label', '試戴預覽');
    dialog.innerHTML = `<h3>試戴預覽</h3>
      ${nameCard(acct, {equip:{...Store.equipOf(acct), [it.slot]:it.id}, size:64, sub:'討論區名片'})}
      <p>${esc(it.name)} · ${fmt(it.price)} 點</p>
      <form method="dialog"><button class="btn ghost">關閉</button>
      ${Store.owns(it.id) ? '<a class="btn gold" href="#/member">我的裝扮</a>' : '<button class="btn gold" value="buy">兌換</button>'}</form>`;
    document.body.append(dialog);
    const dismiss = () => dialog.close();
    window.addEventListener('hashchange', dismiss, {once:true});
    dialog.onclose = () => {
      window.removeEventListener('hashchange', dismiss);
      dialog.remove();
      if (dialog.returnValue === 'buy') btn.closest('.shop-card')?.querySelector('[data-buy]')?.click();
    };
    dialog.showModal();
  });
  $$('[data-buy]').forEach(b => b.onclick = () => {
    if (!requireLogin(() => route())) return;
    const it = itemById(b.dataset.buy);
    if (!confirm(`確定用 ${it.price} 點兌換「${it.name}」？`)) return;
    const r = Store.buyItem(it);
    if (r === 'ok') { toast(`兌換成功：${it.name}`); route(); }
    else toast(r === 'poor' ? '點數不足' : r === 'owned' ? '已經擁有' : '請先登入');
  });
}

/* ---------- 路由 ---------- */
function route() {
  cleanup?.(); cleanup = null;
  const [, page = '', arg] = location.hash.split('/');
  const fn = { '': pages.home, games: pages.games, news: pages.news, forum: pages.forum, play: pages.play,
    shop: pages.shop, member: pages.member, admin: pages.admin }[page] || pages.notfound;
  cleanup = fn(arg) || null;
  renderHeader();
  $('#nav').classList.remove('open');
  if (!document.body.classList.contains('mini-on')) window.scrollTo(0, 0);
}

/* ---------- 啟動 ---------- */
(async function init() {
  buildThemeMenu();
  await Store.loadAccounts();
  $('#login-form').onsubmit = e => {
    e.preventDefault();
    if (Store.source === 'none') { $('#login-err').textContent = '尚未載入帳號清單，請先匯入 accounts.csv'; return; }
    if (Store.login($('#acct').value.trim(), $('#pwd').value)) {
      closeLogin(); $('#pwd').value = ''; toast(`歡迎，${Store.current().account}`);
      const cb = afterLogin; afterLogin = null; route(); cb?.();
    } else $('#login-err').textContent = '帳號或密碼錯誤';
  };
  $('#csv-file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (Store.importCSV(await f.text())) { $('#import-box').style.display = 'none'; $('#login-err').textContent = ''; toast('帳號清單已匯入'); }
    else $('#login-err').textContent = '檔案格式不正確';
  };
  $('#login-close').onclick = closeLogin;
  $('#login-modal').onclick = e => { if (e.target.id === 'login-modal') closeLogin(); };
  $('#menu-btn').onclick = () => $('#nav').classList.toggle('open');
  window.addEventListener('hashchange', route);
  window.addEventListener('store:change', renderHeader);
  route();
})();
