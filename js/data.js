// 平台內容資料：主題、橫幅、最新消息、商城道具、討論區（改這裡就能更新內容）
const Games = {};   // 各遊戲檔案會自行註冊到這裡（見 js/games/*.js）

// 可選主題（CSS 色票在 css/style.css 的 [data-theme="..."]）
const Themes = [
  { id: 'sunny', name: '暖陽黃（預設）', sw: ['#fffdeb', '#ffd28d', '#f38200'] },
  { id: 'sakura', name: '櫻花粉', sw: ['#fff7fa', '#ffc2d6', '#e8578a'] },
  { id: 'mint', name: '薄荷綠', sw: ['#f4fcf9', '#a6e5cf', '#12a37f'] },
  { id: 'night', name: '夜空藍', sw: ['#0d1020', '#2f3770', '#7c6cff'] }
];

const ArcadeCovers = {
  memory: 'assets/arcade/memory.jpg',
  whack: 'assets/arcade/whack.jpg',
  snake: 'assets/arcade/snake.jpg',
  wheel: 'assets/arcade/wheel.jpg',
  drift: 'assets/arcade/drift.jpg'
};

const Banners = [
  { title: '甜心消消樂 100 關上線', text: '經典三消玩法，收集星星換平台點數，全三星最多 5,000 點！', art: '🍬', bg: 'linear-gradient(120deg,#ff7ab6,#ff9a3c 60%,#ffb21e)', image: 'assets/candy/brand/banner_candy.jpg', link: '#/play/candy', cta: '馬上玩' },
  { title: '小遊戲平台 內部 DEMO 上線', text: '登入即可遊玩，遊戲得分換成平台點數，點數可兌換討論區頭像與稱號。', image: 'assets/arcade/lobby.jpg', bg: 'linear-gradient(120deg,#ffb21e,#ff8a00 55%,#fe6a00)', link: '#/games', cta: '進入遊戲大廳' },
  { title: '討論區開張！發文送點數', text: '每天發文前 3 篇各送 10 點、回覆前 5 則各送 3 點。', image: 'assets/arcade/community.jpg', bg: 'linear-gradient(120deg,#ffcf3f,#ffa53a 60%,#ff7a3d)', link: '#/forum', cta: '前往討論區' },
  { title: '幸運轉盤 最高 300 點', text: '每轉一次 20 點，試試今天的手氣。', image: 'assets/arcade/spin.jpg', bg: 'linear-gradient(120deg,#ff9a3c,#f36b21 60%,#e2471f)', link: '#/play/wheel', cta: '去轉轉看' }
];

const NewsCats = { focus: '焦點新聞', event: '遊戲活動', system: '系統公告' };
const News = [
  { id: 8, cat: 'focus', date: '2026-12-17', title: '新遊戲「甜心消消樂」100 關上線！', body: '經典三消玩法：交換糖果湊 3 個同色就能消除，4 連、L 形、5 連會做出條紋糖果、包裝糖果和彩虹糖。\n共 5 章 100 關，目標有分數、果凍、食材、訂單四種。\n首次過關 +20 點，每多拿一顆星 +10 點，100 關全三星最多可拿 5,000 點！' },
  { id: 7, cat: 'focus', date: '2026-12-17', title: '討論區開放！商城道具可裝扮討論區頭像', body: '在點數商城兌換的頭像、頭像框、稱號、名片背景，都可以到「會員中心 → 我的裝扮」裝備，裝備後會顯示在討論區的發文與回覆。' },
  { id: 6, cat: 'event', date: '2026-12-17', title: '冬季挑戰賽：記憶翻牌最少步數排行', body: '活動期間，以最少步數完成記憶翻牌的玩家可獲得額外點數。（DEMO 內容）' },
  { id: 5, cat: 'focus', date: '2026-12-15', title: '小遊戲平台內部 DEMO 開放測試', body: '平台提供 4 款小遊戲，遊戲得分會依規則轉換成平台點數。測試期間點數儲存在各自的瀏覽器中。' },
  { id: 4, cat: 'system', date: '2026-12-12', title: '點數規則說明', body: '記憶翻牌：依步數給 20～100 點。\n打地鼠：每打中一隻 3 點。\n貪吃蛇：每吃一個 5 點。\n幸運轉盤：每次消耗 20 點，獎勵 0～300 點。\n每日簽到：50 點。\n討論區：每天發文前 3 篇各 10 點、回覆前 5 則各 3 點。' },
  { id: 3, cat: 'event', date: '2026-12-10', title: '幸運轉盤 最高 300 點', body: '轉盤獎項：0、10、20、40、60、100、150、300 點。' },
  { id: 2, cat: 'system', date: '2026-12-08', title: '帳號清單說明', body: '測試帳號由管理員統一建立在 data/accounts.csv，如需新增帳號請聯繫管理員。' }
];

// 商城道具：slot 決定裝備位置（avatar 頭像 / frame 頭像框 / title 稱號 / bg 名片背景）
const SlotNames = { avatar: '頭像', frame: '頭像框', title: '稱號', bg: '名片背景' };
const ShopItems = [
  { id: 'av-cat', slot: 'avatar', name: '貓咪頭像', icon: '🐱', price: 150 },
  { id: 'av-fox', slot: 'avatar', name: '狐狸頭像', icon: '🦊', price: 150 },
  { id: 'av-panda', slot: 'avatar', name: '熊貓頭像', icon: '🐼', price: 150 },
  { id: 'av-star', slot: 'avatar', name: '星星頭像', icon: '🌟', price: 250 },
  { id: 'fr-gold', slot: 'frame', name: '金色光環框', price: 300 },
  { id: 'fr-sakura', slot: 'frame', name: '櫻花頭像框', price: 300 },
  { id: 'fr-star', slot: 'frame', name: '流星頭像框', price: 500 },
  { id: 'ti-memory', slot: 'title', name: '稱號「翻牌大師」', label: '翻牌大師', price: 200 },
  { id: 'ti-whack', slot: 'title', name: '稱號「地鼠剋星」', label: '地鼠剋星', price: 200 },
  { id: 'ti-forum', slot: 'title', name: '稱號「論壇達人」', label: '論壇達人', price: 400 },
  { id: 'bg-sunset', slot: 'bg', name: '暖陽名片背景', price: 300 },
  { id: 'bg-sakura', slot: 'bg', name: '櫻吹雪名片背景', price: 400 },
  { id: 'bg-night', slot: 'bg', name: '夜空名片背景', price: 400 }
];

// 討論區
const Boards = { chat: '綜合討論', guide: '遊戲攻略', event: '活動心得', feedback: '意見回饋' };
const ForumRules = { postReward: 10, postDaily: 3, replyReward: 3, replyDaily: 5 };

// 範例帳號的預設裝扮（只在該帳號還沒自己裝備時顯示，讓 DEMO 一打開就看得到效果）
const SeedEquip = {
  admin: { avatar: 'av-star', frame: 'fr-star', title: 'ti-forum', bg: 'bg-night' },
  player02: { avatar: 'av-fox', frame: 'fr-gold', title: 'ti-whack', bg: 'bg-sunset' },
  player03: { avatar: 'av-cat', frame: 'fr-sakura', title: 'ti-memory', bg: 'bg-sakura' }
};

// 討論區預設文章（第一次開啟時寫入瀏覽器，之後的新文章都存在 localStorage）
const SeedPosts = [
  { id: 1, board: 'chat', pinned: true, author: 'admin', time: '2026-12-17T09:00:00+08:00', title: '【公告】討論區使用規則與發文獎勵',
    body: '歡迎來到討論區！\n\n・每天發文前 3 篇，每篇送 10 點\n・每天回覆前 5 則，每則送 3 點\n・在點數商城兌換的頭像、頭像框、稱號、名片背景，到「會員中心 → 我的裝扮」裝備後，會顯示在你的發文和回覆上\n\n請友善發言，禁止洗版。',
    likes: ['player02', 'player03'], replies: [
      { id: 1, author: 'player02', time: '2026-12-17T09:30:00+08:00', body: '金色光環框好閃，買了！', likes: ['player03'] }
    ] },
  { id: 2, board: 'guide', author: 'player03', time: '2026-12-17T10:12:00+08:00', title: '記憶翻牌 16 步內拿滿 100 點的心得',
    body: '先把四個角落翻一輪記位置，接著從中間往外翻。翻到看過的圖案就馬上配對，不要貪多。\n大概練三次就能穩定 16 步內。',
    likes: ['admin'], replies: [
      { id: 1, author: 'player01', time: '2026-12-17T10:40:00+08:00', body: '照做真的有用，第一次拿到 100 點！', likes: [] },
      { id: 2, author: 'tester', time: '2026-12-17T11:05:00+08:00', body: '感謝分享～', likes: [] }
    ] },
  { id: 3, board: 'event', author: 'player02', time: '2026-12-17T11:20:00+08:00', title: '幸運轉盤今天連中兩次 100 點',
    body: '轉了 6 次，扣掉成本還賺 150 點，拿去換了狐狸頭像 🦊',
    likes: [], replies: [] },
  { id: 4, board: 'feedback', author: 'tester', time: '2026-12-17T12:02:00+08:00', title: '希望之後加排行榜',
    body: '打地鼠如果可以看到大家的最高分會更有動力。', likes: ['player01'], replies: [] }
];
