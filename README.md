# 小遊戲平台 DEMO（Mini Game Platform）

純前端、不需要伺服器的小遊戲平台內部 DEMO。可以直接放上 GitHub Pages。

## 怎麼開啟

**方法 A（建議）：用本機伺服器開**，會自動讀取 `data/accounts.csv`
```bash
cd minigame-platform
python -m http.server 8000
# 瀏覽器開 http://localhost:8000
```
（VS Code 用 Live Server 外掛也可以）

**方法 B：直接雙擊 `index.html`**
瀏覽器會擋 `file://` 讀檔，登入視窗會出現「選擇帳號清單」，選 `data/accounts.csv` 就能用（只要匯入一次）。

**方法 C：GitHub Pages**
推上 GitHub → Settings → Pages → 選 main 分支根目錄，會自動讀取 CSV。
⚠️ 公開 repo 的話，`accounts.csv` 的密碼任何人都看得到，請用 private repo 或只放測試帳號。

## 帳號清單 `data/accounts.csv`

| A 帳號 | B 密碼 | C 初始點數 | D 身分 |
|---|---|---|---|
| admin | admin123 | 9999 | admin |
| player01 | pass01 | 500 | player |

- 用 Excel 打開編輯即可，存檔時選「CSV UTF-8」。
- C、D 欄可省略（預設 0 點、player）。
- 身分填 `admin` 的帳號會多出「帳號管理」頁。

## 點數怎麼記錄

- 沒有伺服器，所以點數存在**每台電腦的瀏覽器 localStorage**。
- 第一次登入時，點數 = CSV 的初始點數；之後的增減都記在瀏覽器裡。
- 管理員可在「帳號管理」頁：
  - **匯出帳號點數 CSV**：格式和 `accounts.csv` 一樣，C 欄是目前點數 → 覆蓋原檔即可把點數「存檔」進 repo
  - **匯出點數紀錄 CSV**：每一筆加減點的明細
  - **匯出討論區 CSV**：所有文章與回覆
  - 手動調整點數、重置全部點數

## 主題色

右上角 🎨 可切換：暖陽黃（預設，參考 GAME HOURS 官網的白／米黃／橘配色）、櫻花粉、薄荷綠、夜空藍。選擇會記在瀏覽器。
新增主題：在 `css/style.css` 複製一段 `[data-theme="xxx"]` 改色票，再到 `js/data.js` 的 `Themes` 加一筆。

## 討論區

- 看板：綜合討論、遊戲攻略、活動心得、意見回饋（在 `js/data.js` 的 `Boards` 修改）
- 可發文、回覆、按讚；管理員可置頂、刪文
- 文章存在瀏覽器 localStorage，**同一台電腦**登入不同帳號可以互相看到；不同電腦之間不會同步（需要後端）
- 預設範例文章在 `js/data.js` 的 `SeedPosts`，管理頁可「重置討論區」回到範例

## 商城道具 × 討論區

商城道具分 4 種欄位，兌換後到「會員中心 → 我的裝扮」裝備，會顯示在討論區的發文與回覆：

| 欄位 | 道具 | 顯示位置 |
|---|---|---|
| 頭像 | 貓咪、狐狸、熊貓、星星 | 所有頭像 |
| 頭像框 | 金色光環、櫻花、流星（動態） | 頭像外框 |
| 稱號 | 翻牌大師、地鼠剋星、論壇達人 | 名字旁邊 |
| 名片背景 | 暖陽、櫻吹雪、夜空 | 文章作者名片 |

新增道具：在 `js/data.js` 的 `ShopItems` 加一筆，頭像框／稱號／名片背景要在 `css/style.css` 加對應 class（`.av.fr-xxx`、`.ttl.ti-xxx`、`.namecard.bg-xxx`）。
`SeedEquip` 是範例帳號的預設裝扮，帳號自己裝備任一道具後就會改用自己的設定。

## 電子寵物「兔吉」

畫面底部會有兔吉散步（右上角 🎨 選單可以隱藏／顯示）。

- 走走停停，會揮手、眨眼；40 秒沒互動會打瞌睡
- 點一下：跳起來、開心瞇眼、說一句話；**1.5 秒內連點 3 下會飛起來**
- 換頁時說對應的話；得到點數會冒愛心眼，兌換道具會驚訝
- 玩遊戲時會乖乖待在右下角
- 只有兔吉身體範圍可以點，不會擋到後面的按鈕

檔案：`js/pet/tuji-pet.js`（元件，改寫自原始 tuji-motion.js）、`js/pet/pet-setup.js`（台詞與平台串接）、`assets/pet/*.png`（圖片）。
台詞改 `pet-setup.js` 的 `Lines`。元件也能單獨用在其他頁面：

```html
<script src="js/pet/tuji-pet.js"></script>
<tuji-pet assets="assets/pet/" range="screen" style="position:fixed;right:20px;bottom:4px;width:130px"></tuji-pet>
<script>
  const pet = document.querySelector('tuji-pet');
  pet.say('你好！');            // 對話泡泡
  pet.emote('love', 2000);      // happy / love / surprised / sleepy
</script>
```

## 甜心消消樂（三消遊戲，100 關）

規則比照經典三消：交換相鄰糖果湊 3 個以上同色就消除，只有能消除的交換才成立。

| 特殊糖果 | 怎麼做出來 | 效果 |
|---|---|---|
| 條紋糖果 | 4 連 | 消除整列或整行（條紋方向） |
| 包裝糖果 | L 形 / T 形 | 3×3 爆炸兩次 |
| 彩虹糖 | 5 連 | 跟任一糖果交換，消除該顏色全部 |

組合技：條紋+條紋（十字）、條紋+包裝（3 列 + 3 行）、包裝+包裝（5×5 爆炸兩次）、彩虹+條紋／包裝（該色全變成特殊糖果再引爆）、彩虹+彩虹（全盤消除）。
連鎖消除分數加倍、沒有步可走自動洗牌、過關後剩餘步數變成條紋糖果全部引爆（甜蜜狂歡）。

- **關卡目標**：分數、清除果凍（1～2 層）、運送食材（櫻桃 / 榛果送到最下方）、收集訂單（指定顏色、條紋、包裝、彩虹）
- **障礙**：糖霜（1～3 層，旁邊消除會敲掉一層）、鎖鏈（消一次解鎖）、各種不規則盤面
- **5 章 100 關**，每關一～三星；進度依帳號存在瀏覽器；管理員帳號全部關卡解鎖
- **平台點數**：首次過關 +20 點，每多一顆星 +10 點（全三星合計最多 5,000 點）

檔案：

```
js/games/match3/engine.js   規則引擎（純邏輯，Node 也能跑）
js/games/match3/levels.js   100 關資料（可以直接手改步數、目標、盤面）
js/games/match3/match3.js   畫面、動畫、操作、關卡地圖
tools/gen-levels.js         關卡產生器 + 電腦玩家校正
tools/build-levels.js       把產生的關卡合併成 levels.js
```

關卡怎麼來的：產生器依難度曲線設計盤面、目標、障礙，再讓電腦玩家每關實際玩約 30 次，
依所需步數決定步數與星星門檻（電腦玩家過關率：1～10 關約 93%、11～50 關約 82%、51～100 關約 69%）。
重新產生：`node tools/gen-levels.js 1 100`，再 `node tools/build-levels.js`（需要 Node.js）。

之後用 `tools/ease-levels.js` 依「一般玩家」再放寬一次：模擬一個每步有 45% 機率不挑最佳解的玩家，
把步數加到他大多能過關，分數門檻只降不升，盤面不變。一般玩家過關率約：1～10 關 95%、11～50 關 85～90%、
51～100 關 75～85%（每 10 關的難關會再低一點）。
重跑：`node tools/ease-levels.js 1 100`（結果寫在 tools/levels-out/eased-*.json），只量過關率：`node tools/ease-levels.js 1 100 --measure`。

### 美術圖素 `assets/candy/`

81 張圖素（糖果、盤面格子、障礙、特效、介面框、地圖、各章遊戲背景、封面橫幅、鼓勵字樣），
規格與檔名見美術需求文件。資料夾分類：

```
assets/candy/candy/   糖果、條紋、包裝、彩虹糖、食材
assets/candy/board/   格子、果凍、糖霜、鎖鏈、盤面外框與底
assets/candy/fx/      光束、爆炸、彩虹爆發、碎片、閃光
assets/candy/ui/      步數框、目標框、分數條、按鈕、面板、緞帶、星星、圖示
assets/candy/map/     關卡地圖背景（5 章）、節點、章節牌、路徑點
assets/candy/bg/      遊戲中背景（5 章）
assets/candy/brand/   遊戲大廳封面、首頁橫幅
assets/candy/text/    鼓勵字樣（讚！超讚！太神了！無敵！甜蜜狂歡！洗牌！）
```

要換圖：用同檔名直接覆蓋即可（建議維持原尺寸、透明背景）。
任何一張圖載入失敗時，遊戲會自動改用程式畫的版本，不會壞掉。

## 點數規則

| 項目 | 規則 |
|---|---|
| 記憶翻牌 | 16 步內 100 點，每多 1 步少 4 點，最低 20 點 |
| 打地鼠 | 30 秒，每打中 1 隻 3 點 |
| 貪吃蛇 | 每吃 1 個 5 點 |
| 幸運轉盤 | 每轉一次 -20 點，獎勵 0～300 點 |
| 甜心消消樂 | 首次過關 +20 點，每多一顆星 +10 點 |
| 每日簽到 | 50 點 |
| 討論區發文 | 每天前 3 篇，每篇 10 點 |
| 討論區回覆 | 每天前 5 則，每則 3 點 |
| 點數商城 | 用點數兌換頭像、頭像框、稱號、名片背景 |

## 檔案結構

```
index.html          頁面骨架（頁首、登入視窗、頁尾）
css/style.css       樣式
js/data.js          主題、橫幅、最新消息、商城道具、討論區看板與範例文章（改內容改這裡）
js/store.js         帳號登入、點數、道具裝扮、討論區資料、匯出
js/app.js           頁面：首頁 / 遊戲大廳 / 最新消息 / 討論區 / 遊戲 / 商城 / 會員中心 / 帳號管理
js/games/*.js       各個小遊戲（match3/ 是甜心消消樂）
tools/              關卡產生與校正工具（Node.js）
js/pet/             電子寵物兔吉
assets/pet/         兔吉圖片
assets/candy/       甜心消消樂美術圖素
data/accounts.csv   帳號清單
```

## 新增一款遊戲

1. 在 `js/games/` 新增 `xxx.js`：
```js
Games.xxx = {
  id: 'xxx', name: '遊戲名稱', icon: '🎯', tags: ['new'],   // new=最新上市, hot=熱門推薦
  bg: 'linear-gradient(135deg,#333,#666)',
  desc: '卡片上的簡介', rule: '開始畫面的規則說明',
  mount(stage, api) {
    // stage：遊戲畫面容器
    // api.setHud(html)          更新上方狀態列
    // api.finish(說明, 點數)     結束遊戲並發點數
    // api.earn(點數, 原因) / api.spend(點數, 原因)  即時加扣點
    return () => { /* 離開頁面時清除計時器 */ };
  }
};
```
2. 在 `index.html` 的 `js/app.js` 前加一行 `<script src="js/games/xxx.js"></script>`。

## 參考的網站架構（GAME HOURS）

頁首導覽（最新消息 / 遊戲大廳 / 儲值中心 / 客服中心 / 會員中心 + 登入）→ 首頁輪播橫幅 → 推薦遊戲（含「敬請期待」佔位）→ 優惠商品 → 頁尾；
遊戲大廳有 ALL / 最新上市 / 熱門推薦分頁；最新消息有 ALL / 焦點新聞 / 遊戲資料 / 系統公告 / 遊戲活動分類。
DEMO 把「儲值中心」換成「點數商城」，客服中心先省略，另外加了討論區；右側浮動的「每日簽到」標籤仿照官網的「前往儲值」。

## 之後接伺服器

`js/store.js` 是唯一碰資料的地方。之後要接後端（或 Firebase / Supabase），只需改寫裡面的 `Store`（登入、點數、道具）和 `Forum`（文章）兩個物件，其他頁面不用動。
