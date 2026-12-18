// 把兔吉放到平台上：換頁說話、點擊反應、得到點數時的反應、開關
const Pet = (() => {
  const KEY = 'mgp_pet';
  let pet = null;

  const Lines = {
    click: ['嘿嘿～好癢！', '再摸一下嘛～', '今天也要加油喔！', '要不要去玩遊戲？', '兔吉最喜歡你了 ♥', '肚子餓了…想吃紅蘿蔔', '戳我幹嘛啦 >///<'],
    fly: ['飛～起～來～！', '哇啊啊啊——！', '兔吉會飛喔！'],
    pages: {
      '': '歡迎回來～', games: '今天想玩哪一款？', play: '加油！兔吉幫你打氣！', news: '有新消息耶！',
      forum: '來討論區聊天吧～', shop: '有新頭像耶，好想要～', member: '記得每日簽到喔！', admin: '管理員辛苦了～'
    }
  };
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  function create() {
    if (pet) return;
    pet = document.createElement('tuji-pet');
    pet.className = 'site-pet';
    // 直接寫在元素上：固定在「畫面」底部（不是頁面底部），就算 CSS 被快取成舊版也不會跑掉
    Object.assign(pet.style, { position: 'fixed', right: '20px', bottom: '4px', zIndex: '60' });
    pet.setAttribute('range', '0.1');
    pet.setAttribute('assets', 'assets/pet/');
    pet.addEventListener('pet:click', e => pet.say(e.detail.fly ? pick(Lines.fly) : pick(Lines.click)));
    document.body.appendChild(pet);
    onRoute();
  }
  function destroy() { pet?.remove(); pet = null; }

  const wide = matchMedia('(min-width: 1440px)');
  let greeting;
  function onRoute() {
    clearTimeout(greeting);
    if (!pet) return;
    const page = location.hash.split('/')[1] || '';
    const playing = page === 'play';
    pet.toggleAttribute('playing', playing);
    pet.setAttribute('motion', playing ? 'still' : wide.matches ? 'auto' : 'wave');
    const line = Lines.pages[page];
    if (playing) pet.say(line, 1600);
    else if (wide.matches && line) greeting = setTimeout(() => pet?.say(line, 2200), 500);
  }
  wide.addEventListener('change', onRoute);

  window.addEventListener('hashchange', onRoute);
  window.addEventListener('points:change', e => {
    if (!pet) return;
    const { delta, reason } = e.detail;
    if (delta > 0) { pet.emote('love', 2200); pet.say(`+${delta} 點！好棒～`); }
    else if (reason.startsWith('兌換')) { pet.emote('surprised', 900); pet.say('新道具！超適合你～'); }
  });

  const enabled = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
  function set(on) {
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {}
    on ? create() : destroy();
  }
  if (enabled()) (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', create) : create());

  // 給遊戲用：兔吉做表情並說一句話（emote：happy / love / surprised / sleepy / sad）
  function react(emote, line, ms = 2000) { if (!pet) return; if (emote) pet.emote(emote, ms); if (line) pet.say(line, ms); }

  return { enabled, set, react, get el() { return pet; } };
})();
