// 帳號與點數管理（純前端，資料存在瀏覽器 localStorage）
// 帳號清單來源：data/accounts.csv（A 帳號、B 密碼、C 初始點數、D 身分）
const Store = (() => {
  const STATE_KEY = 'mgp_state_v1';      // 每個帳號的點數、紀錄
  const SESSION_KEY = 'mgp_session';     // 目前登入的帳號
  const CSV_KEY = 'mgp_accounts_csv';    // 手動匯入的帳號清單（file:// 時使用）

  let accounts = {};   // { 帳號: { password, initPoints, role } }
  let source = 'none';
  let state = load();

  function load() {
    try { return JSON.parse(localStorage.getItem(STATE_KEY)) || { users: {} }; }
    catch { return { users: {} }; }
  }
  function save() {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch {}
    window.dispatchEvent(new CustomEvent('store:change'));
  }

  function parseCSV(text) {
    const result = {};
    text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((line, i) => {
      const cells = line.split(',').map(s => s.trim().replace(/^"|"$/g, ''));
      const [acct, pwd, pts, role] = cells;
      if (!acct || !pwd) return;
      if (i === 0 && /帳號|account/i.test(acct)) return; // 標題列
      result[acct] = { password: pwd, initPoints: parseInt(pts, 10) || 0, role: (role || 'player').toLowerCase() };
    });
    return result;
  }

  async function loadAccounts() {
    try {
      const res = await fetch('data/accounts.csv', { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status);
      accounts = parseCSV(await res.text());
      source = 'file';
    } catch {
      const cached = localStorage.getItem(CSV_KEY);
      if (cached) { accounts = parseCSV(cached); source = 'imported'; }
      else { accounts = {}; source = 'none'; }
    }
    return source;
  }

  function importCSV(text) {
    const parsed = parseCSV(text);
    if (!Object.keys(parsed).length) return false;
    accounts = parsed; source = 'imported';
    try { localStorage.setItem(CSV_KEY, text); } catch {}
    save();
    return true;
  }

  function userData(acct) {
    if (!state.users[acct]) {
      state.users[acct] = { points: accounts[acct]?.initPoints ?? 0, history: [], lastCheckin: null, plays: 0 };
    }
    return state.users[acct];
  }

  function login(acct, pwd) {
    const a = accounts[acct];
    if (!a || a.password !== pwd) return false;
    userData(acct);
    sessionStorage.setItem(SESSION_KEY, acct);
    try { localStorage.setItem(SESSION_KEY, acct); } catch {}
    save();
    return true;
  }
  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
    try { localStorage.removeItem(SESSION_KEY); } catch {}
    save();
  }
  function current() {
    const acct = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
    if (!acct || !accounts[acct]) return null;
    return { account: acct, role: accounts[acct].role, ...userData(acct) };
  }

  // delta 為正：加點；為負：扣點（點數不足回傳 false）
  function addPoints(delta, reason, acct) {
    acct = acct || current()?.account;
    if (!acct) return false;
    const u = userData(acct);
    if (u.points + delta < 0) return false;
    u.points += delta;
    u.history.unshift({ time: new Date().toISOString(), delta, reason, balance: u.points });
    u.history = u.history.slice(0, 200);
    save();
    window.dispatchEvent(new CustomEvent('points:change', { detail: { account: acct, delta, reason } }));
    return true;
  }

  function today() { return new Date().toLocaleDateString('sv-SE'); }
  function canCheckin() { const u = current(); return !!u && u.lastCheckin !== today(); }
  function checkin(amount) {
    const u = current(); if (!u || !canCheckin()) return false;
    state.users[u.account].lastCheckin = today();
    return addPoints(amount, '每日簽到');
  }
  function countPlay() { const u = current(); if (u) { state.users[u.account].plays++; save(); } }

  function allUsers() {
    return Object.entries(accounts).map(([acct, a]) => ({
      account: acct, password: a.password, role: a.role, initPoints: a.initPoints,
      points: state.users[acct]?.points ?? a.initPoints,
      plays: state.users[acct]?.plays ?? 0,
      lastActive: state.users[acct]?.history?.[0]?.time ?? ''
    }));
  }

  // 匯出目前點數，C 欄改成現在的點數 → 可直接覆蓋 data/accounts.csv
  function exportCSV() {
    const rows = [['帳號', '密碼', '初始點數', '身分'], ...allUsers().map(u => [u.account, u.password, u.points, u.role])];
    return '\uFEFF' + rows.map(r => r.join(',')).join('\r\n');
  }
  function exportHistoryCSV() {
    const rows = [['帳號', '時間', '變動', '原因', '餘額']];
    Object.entries(state.users).forEach(([acct, u]) =>
      u.history.forEach(h => rows.push([acct, h.time, h.delta, h.reason, h.balance])));
    return '\uFEFF' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  }
  function resetAll() { state = { users: {} }; save(); }

  // ---------- 道具 / 裝扮 ----------
  function inv(acct) { const u = userData(acct); u.items ||= []; u.equip ||= {}; return u; }
  function owns(id) { const u = current(); return !!u && inv(u.account).items.includes(id); }
  function myItems() { const u = current(); return u ? inv(u.account).items : []; }
  // 回傳 'login' | 'owned' | 'poor' | 'ok'
  function buyItem(item) {
    const u = current(); if (!u) return 'login';
    const d = inv(u.account);
    if (d.items.includes(item.id)) return 'owned';
    if (!addPoints(-item.price, `兌換 ${item.name}`)) return 'poor';
    d.items.push(item.id);
    if (!d.equip[item.slot]) d.equip[item.slot] = item.id;   // 該欄位空著就自動裝上
    save(); return 'ok';
  }
  function toggleEquip(slot, id) {
    const u = current(); if (!u) return;
    const d = inv(u.account);
    d.equip[slot] = d.equip[slot] === id ? null : id;
    save();
  }
  // 任何帳號的裝扮（討論區顯示用）
  function equipOf(acct) {
    const e = state.users[acct]?.equip;
    return e && Object.values(e).some(Boolean) ? e : (typeof SeedEquip !== 'undefined' && SeedEquip[acct]) || {};
  }

  // ---------- 每日次數（討論區獎勵上限用） ----------
  function dailyCount(key) {
    const u = current(); if (!u) return 0;
    const d = userData(u.account);
    if (!d.daily || d.daily.date !== today()) d.daily = { date: today() };
    return d.daily[key] || 0;
  }
  function bumpDaily(key) { const u = current(); dailyCount(key); userData(u.account).daily[key] = (userData(u.account).daily[key] || 0) + 1; }

  return { loadAccounts, importCSV, login, logout, current, addPoints, canCheckin, checkin, countPlay,
    allUsers, exportCSV, exportHistoryCSV, resetAll, owns, myItems, buyItem, toggleEquip, equipOf,
    dailyCount, bumpDaily, isAccount: a => !!accounts[a], get source() { return source; } };
})();

// ---------- 討論區（文章存在 localStorage，同一台電腦的帳號互相看得到） ----------
const Forum = (() => {
  const KEY = 'mgp_forum_v1';
  let data = load();
  function load() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d?.posts) return d; } catch {}
    return seed();
  }
  function seed() { return { seq: Math.max(...SeedPosts.map(p => p.id)) + 1, posts: JSON.parse(JSON.stringify(SeedPosts)) }; }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
    window.dispatchEvent(new CustomEvent('store:change'));
  }
  const find = id => data.posts.find(p => p.id === +id);

  function list(board, sort) {
    const posts = data.posts.filter(p => board === 'all' || p.board === board);
    const score = p => sort === 'hot' ? p.likes.length * 2 + p.replies.length : new Date(lastTime(p)).getTime();
    return posts.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || score(b) - score(a));
  }
  const lastTime = p => p.replies.length ? p.replies[p.replies.length - 1].time : p.time;

  // 發文 / 回覆後依每日上限給點數，回傳獲得點數
  function reward(kind) {
    const r = ForumRules, limit = kind === 'post' ? r.postDaily : r.replyDaily, pts = kind === 'post' ? r.postReward : r.replyReward;
    if (Store.dailyCount(kind) >= limit) return 0;
    Store.bumpDaily(kind);
    Store.addPoints(pts, kind === 'post' ? '討論區發文' : '討論區回覆');
    return pts;
  }
  function createPost(board, title, body) {
    const u = Store.current(); if (!u) return null;
    const post = { id: data.seq++, board, title, body, author: u.account, time: new Date().toISOString(), likes: [], replies: [] };
    data.posts.push(post); save();
    return { post, pts: reward('post') };
  }
  function reply(postId, body) {
    const u = Store.current(), p = find(postId); if (!u || !p) return null;
    p.replies.push({ id: (p.replies.at(-1)?.id || 0) + 1, author: u.account, time: new Date().toISOString(), body, likes: [] });
    save();
    return { pts: reward('reply') };
  }
  function toggleLike(postId, replyId) {
    const u = Store.current(), p = find(postId); if (!u || !p) return;
    const target = replyId ? p.replies.find(r => r.id === +replyId) : p;
    const i = target.likes.indexOf(u.account);
    i >= 0 ? target.likes.splice(i, 1) : target.likes.push(u.account);
    save();
  }
  function remove(postId, replyId) {
    if (replyId) { const p = find(postId); p.replies = p.replies.filter(r => r.id !== +replyId); }
    else data.posts = data.posts.filter(p => p.id !== +postId);
    save();
  }
  function togglePin(postId) { const p = find(postId); p.pinned = !p.pinned; save(); }
  function statsOf(acct) {
    return { posts: data.posts.filter(p => p.author === acct).length,
      replies: data.posts.reduce((n, p) => n + p.replies.filter(r => r.author === acct).length, 0) };
  }
  function reset() { data = seed(); save(); }
  function exportCSV() {
    const rows = [['文章ID', '看板', '類型', '作者', '時間', '標題', '內容', '讚數']];
    data.posts.forEach(p => {
      rows.push([p.id, Boards[p.board], '文章', p.author, p.time, p.title, p.body, p.likes.length]);
      p.replies.forEach(r => rows.push([p.id, Boards[p.board], '回覆', r.author, r.time, '', r.body, r.likes.length]));
    });
    return '\uFEFF' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  }
  return { list, get: find, createPost, reply, toggleLike, remove, togglePin, statsOf, reset, exportCSV, lastTime };
})();
