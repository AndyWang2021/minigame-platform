// 甜心消消樂：試玩紀錄（存在這台電腦的瀏覽器裡，管理員可在「帳號管理」查看與匯出）
// 每玩一局記一筆：過關 / 失敗 / 中途離開，以及剩幾步、目標完成幾成、花了幾秒
const Match3PlayLog = (() => {
  const KEY = 'mgp_m3_playlog', MAX = 20000;
  const RESULT = { win: '過關', lose: '失敗', quit: '中途離開' };
  const GOAL = { score: '分數', jelly: '果凍', ingredients: '食材', order: '訂單' };

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
  function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); } catch {} }

  // 目標完成度 0～1
  function goalDone(p) {
    if (p.type === 'jelly') return p.total ? (p.total - p.left) / p.total : 1;
    if (p.type === 'ingredients') return p.total ? p.got / p.total : 1;
    if (p.type === 'order') { const need = p.orders.reduce((s, o) => s + o.n, 0); return need ? p.orders.reduce((s, o) => s + Math.min(o.got, o.n), 0) / need : 1; }
    return p.target ? Math.min(1, p.score / p.target) : 1;
  }

  // eng：Match3 引擎；result：win / lose / quit；leftAtWin：達成目標那一刻剩幾步（之後的甜蜜狂歡會把步數用完）
  function record(acct, level, eng, result, startedAt, leftAtWin = null) {
    const list = load();
    list.push({
      t: Date.now(), acct: acct || '-', lv: level, r: result, goal: eng.goal.type,
      moves: eng.level.moves, used: eng.movesUsed,
      left: result === 'win' && leftAtWin != null ? leftAtWin : eng.movesLeft,
      extra: eng.extraMoves || 0, boost: eng.boostersUsed || 0, cont: eng.continues || 0,
      score: eng.score, stars: result === 'win' ? eng.starsFor(eng.score) : 0,
      done: Math.round(goalDone(eng.progress()) * 100), sec: Math.round((Date.now() - startedAt) / 1000)
    });
    save(list);
  }

  // 依關卡彙總
  function summary() {
    const by = {};
    for (const x of load()) {
      const s = by[x.lv] || (by[x.lv] = { lv: x.lv, goal: x.goal, moves: x.moves, plays: 0, win: 0, lose: 0, quit: 0, players: new Set(), helped: 0, cont: 0, leftSum: 0, doneLoseSum: 0, secSum: 0, stars: [0, 0, 0, 0] });
      s.plays++; s[x.r]++; if (x.extra || x.boost || x.cont) s.helped++; s.cont += x.cont || 0; s.players.add(x.acct); s.secSum += x.sec; s.moves = x.moves;
      if (x.r === 'win') { s.leftSum += x.left; s.stars[x.stars]++; }
      if (x.r === 'lose') s.doneLoseSum += x.done;
    }
    return Object.values(by).sort((a, b) => a.lv - b.lv).map(s => {
      const ended = s.win + s.lose;
      return {
        lv: s.lv, goal: GOAL[s.goal] || s.goal, moves: s.moves, players: s.players.size, plays: s.plays,
        win: s.win, lose: s.lose, quit: s.quit,
        winRate: ended ? Math.round(s.win / ended * 100) : null,
        avgLeft: s.win ? +(s.leftSum / s.win).toFixed(1) : null,
        loseDone: s.lose ? Math.round(s.doneLoseSum / s.lose) : null,
        avgSec: s.plays ? Math.round(s.secSum / s.plays) : 0,
        helped: s.helped, cont: s.cont,
        stars: s.stars.slice(1)
      };
    });
  }

  const cell = c => `"${String(c ?? '').replace(/"/g, '""')}"`;
  const csv = rows => '\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n');
  function summaryCSV() {
    return csv([['關卡', '目標', '步數', '玩家數', '局數', '過關', '失敗', '中途離開', '過關率%（不含中途離開）', '過關時平均剩餘步數', '失敗時平均目標完成%', '平均每局秒數', '用了道具或續關的局數', '續關總次數', '一星', '二星', '三星'],
      ...summary().map(s => [s.lv, s.goal, s.moves, s.players, s.plays, s.win, s.lose, s.quit, s.winRate, s.avgLeft, s.loseDone, s.avgSec, s.helped, s.cont, ...s.stars])]);
  }
  function rawCSV() {
    return csv([['時間', '帳號', '關卡', '結果', '目標', '步數', '已用步數', '剩餘步數', '分數', '星數', '目標完成%', '秒數', '加買步數', '道具次數', '續關次數'],
      ...load().map(x => [new Date(x.t).toLocaleString('zh-TW', { hour12: false }), x.acct, x.lv, RESULT[x.r], GOAL[x.goal] || x.goal, x.moves, x.used, x.left, x.score, x.stars, x.done, x.sec, x.extra || 0, x.boost || 0, x.cont || 0])]);
  }
  function clear() { try { localStorage.removeItem(KEY); } catch {} }

  return { record, load, summary, summaryCSV, rawCSV, clear };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Match3PlayLog;
