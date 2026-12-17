// 把 tools/levels-out/*.json 合併成 js/games/match3/levels.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, 'levels-out');
const levels = [];
for (let n = 1; n <= 100; n++) {
  const L = JSON.parse(fs.readFileSync(path.join(dir, `level-${String(n).padStart(3, '0')}.json`)));
  if (L.check && L.check.botWin < .35) L.moves += 4;          // 太突兀的難關稍微放寬
  levels.push({ id: L.id, colors: L.colors, moves: L.moves, goal: L.goal, stars: L.stars, layout: L.layout });
}
const body = levels.map(l => '  ' + JSON.stringify(l)).join(',\n');
fs.writeFileSync(path.join(__dirname, '..', 'js/games/match3/levels.js'),
`// 甜心消消樂 100 關（由 tools/gen-levels.js 產生、電腦玩家實測校正；可直接手動修改）
// layout：' ' 洞、'.' 一般、j/J 果凍 1/2 層、f/F/G 糖霜 1/2/3 層、l 鎖鏈、k 鎖鏈+果凍
// goal：score 分數 / jelly 清除果凍 / ingredients 運送食材 / order 收集訂單（color 顏色 0~5、striped 條紋、wrapped 包裝、bomb 彩虹）
// stars：一、二、三星分數門檻（score 關的一星就是過關分數）
const Match3Levels = [
${body}
];
if (typeof module !== 'undefined' && module.exports) module.exports = Match3Levels;
`);
console.log('wrote', levels.length, 'levels', fs.statSync(path.join(__dirname, '..', 'js/games/match3/levels.js')).size, 'bytes');
