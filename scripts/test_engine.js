// 规则回归测试: node scripts/test_engine.js
// 遍历 12 城 x 天数 x 风格 x 跨城 x 预算档, 用引擎自检逐条核对行程规则
const fs = require("fs"), path = require("path");
global.window = {};
for (const f of ["data", "poi_data", "engine"]) (0, eval)(fs.readFileSync(path.join(__dirname, "../demo/js", f + ".js"), "utf8"));
const E = window.TB_ENGINE, P = window.TB_POI, all = {}, ex = {};
let combo = 0, n = 0, badPlans = 0, ms = 0;
const styles = [["休闲"], ["科技"], ["人文"], ["自然"], ["艺术"], ["热门"], ["人文", "自然"], ["科技", "艺术"]];
for (const c of P.cities) for (const days of [3, 5, 7]) for (const st of styles) for (const cross of [false, true]) for (const pos of [0.12, 0.4]) {
  if (++combo % 5) continue; const people = [1, 2, 4, 8][n % 4], r = E.budgetRange(c.name, days, people);
  const p = { city: c.name, people, peopleLabel: people + "人", days, styles: st, focus: [[], ["美食"], ["酒店", "景点"]][n % 3], cross, start: n % 2 ? "机场" : "高铁站", end: n % 5 ? "高铁站" : "机场", budget: Math.round(r.min + (r.max - r.min) * pos) };
  const t = Date.now(), out = E.generate(p); ms = Math.max(ms, Date.now() - t);
  for (const x of out) { n++; if (x.bad.length) badPlans++; x.bad.forEach(b => { const k = b.replace(/^D\d+ /, "").replace(/\d+/g, "#").replace(/(重复|越界|缓冲) .*/, "$1"); all[k] = (all[k] || 0) + 1; ex[k] = ex[k] || `${c.name} ${days}天 ${st} 跨城${cross} ${p.start}-${p.end} 预算${p.budget}: ${b}`; }); }
}
console.log("线路总数", n, "全部规则通过", n - badPlans, "有违反", badPlans, "| 单次生成最长", ms, "ms");
Object.entries(all).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(v, k, "例:", ex[k]));
// 预算侧重点是否生效
const g = f => { const r = E.budgetRange("宁波", 3, 2), o = E.generate({ city: "宁波", people: 2, peopleLabel: "2人", days: 3, styles: ["人文"], focus: f, cross: false, start: "机场", end: "高铁站", budget: 1500 }); return f.join("+") + " " + JSON.stringify(o[0].pc) + JSON.stringify(o[0].tiers) + " 区间" + r.min + "-" + r.max; };
[[], ["美食"], ["酒店"], ["景点"]].forEach(f => console.log("侧重", g(f)));
