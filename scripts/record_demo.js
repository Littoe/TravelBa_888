// 自动演示并录屏: node scripts/record_demo.js  -> docs/demo.mp4 (需先在 demo 目录运行 python -m http.server 8000)
// 用 Edge + DevTools 协议发送真实鼠标事件, 逐帧截取画面, 最后用 ffmpeg 合成
const fs = require("fs"), path = require("path"), os = require("os"), { spawn, spawnSync } = require("child_process");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", PORT = 9377, BASE = "http://localhost:8000";
const W = 1536, H = 864, DPR = 1.25, OUT = path.join(__dirname, "../docs/demo.mp4");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "tb_rec_")), FR = path.join(TMP, "f"); fs.mkdirSync(FR);
const sleep = t => new Promise(r => setTimeout(r, t));
const STEPS = ["地球仪首页", "全国城市地图", "城市地图", "行程定制", "三条线路总览", "每日行程联动", "导出数据", "高铁跨城"];

const HOST = `<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><style>
@font-face{font-family:DouYu;src:url(/fonts/douyu.ttf)}
*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:radial-gradient(circle at 50% 45%,#14264f,#060a16 75%);font-family:DouYu,"Microsoft YaHei",sans-serif;color:#fff}
#ph{position:absolute;left:545px;top:12px;width:446px;height:840px;border:8px solid #1b2540;border-radius:30px;overflow:hidden;box-shadow:0 20px 60px #0009;background:#000}
#ph iframe{width:430px;height:824px;border:0;display:block}
#l{position:absolute;left:64px;top:250px;width:430px;transition:opacity .25s}
#l .n{font-size:20px;color:#ff5a4d}#l h1{font-weight:normal;font-size:42px;margin:10px 0 18px;line-height:1.25}#l p{font-size:21px;line-height:1.7;color:#b9c8ea;margin:0;white-space:pre-line}
#brand{position:absolute;left:64px;top:52px;font-size:40px;letter-spacing:6px;color:transparent;-webkit-text-stroke:1.2px #fff}
#foot{position:absolute;left:64px;bottom:40px;width:440px;font-size:14px;line-height:1.7;color:#7486b0}
#r{position:absolute;left:1050px;top:200px;width:420px}.s{display:flex;gap:14px;font-size:20px;padding:11px 0;color:#5d6d95;transition:.3s}.s.on{color:#fff}.s i{font-style:normal;width:26px;color:inherit}.s.on i{color:#ff5a4d}
#clip{position:absolute;left:1030px;top:70px;width:466px;height:724px;background:#fff;color:#1b2233;border-radius:16px;padding:20px;opacity:0;transition:.35s;transform:translateX(30px);overflow:hidden}#clip.on{opacity:1;transform:none}
#clip b{font-weight:normal;font-size:19px;color:#2f6ff0}#clip pre{font:13px/1.65 "Microsoft YaHei",sans-serif;white-space:pre-wrap;word-break:break-all;margin:12px 0 0}
#cur{position:absolute;left:0;top:0;width:26px;height:26px;margin:-13px;border-radius:50%;background:#ffffff70;border:2px solid #fff;box-shadow:0 0 0 1.5px #0007,0 2px 8px #0008;pointer-events:none;z-index:9;transform:translate(1100px,700px)}
#cur.dn{background:#ff3b30cc}
#cover{pointer-events:none;position:absolute;inset:0;z-index:20;background:#060a16;display:flex;flex-direction:column;align-items:center;justify-content:center;transition:opacity .7s}#cover h1{font-weight:normal;font-size:110px;letter-spacing:18px;margin:0;color:transparent;-webkit-text-stroke:2.4px #fff}#cover p{font-size:26px;color:#a9bce8;margin:22px 0 0;white-space:pre-line;text-align:center;line-height:1.8}
</style><div id="brand">旅游吧</div><div id="l"><div class="n"></div><h1></h1><p></p></div>
<div id="foot">功能演示 demo · 长三角 12 城<br>房价和大部分门票为估算价，交通时长按距离估算</div>
<div id="r">${STEPS.map((s, i) => `<div class="s"><i>${i + 1}</i>${s}</div>`).join("")}</div>
<div id="clip"><b></b><pre></pre></div><div id="ph"><iframe id="f" src="/index.html" allow="clipboard-read; clipboard-write"></iframe></div><div id="cur"></div>
<div id="cover"><h1>旅游吧</h1><p>TravelBa · 旅行行程规划 功能演示</p></div>
<script>
const $=q=>document.querySelector(q);
window.F=()=>$("#f").contentWindow;
window.cap=(i,t,p)=>{$("#l").style.opacity=0;setTimeout(()=>{$("#l .n").textContent="0"+(i+1);$("#l h1").textContent=t;$("#l p").textContent=p;$("#l").style.opacity=1;document.querySelectorAll(".s").forEach((e,k)=>e.classList.toggle("on",k===i))},230)};
window.cur=(x,y,ms)=>{const c=$("#cur");c.style.transition="transform "+ms+"ms cubic-bezier(.4,0,.2,1),background .1s";c.style.transform="translate("+x+"px,"+y+"px)"};
window.at=(el)=>{const r=el.getBoundingClientRect(),o=$("#f").getBoundingClientRect();return[o.x+r.x+r.width/2,o.y+r.y+r.height/2]};
window.cityAt=(box,name)=>{const d=F().document,G=F().TB_GEO[box],i=G.cities.findIndex(c=>c.n.startsWith(name));if(i<0)return null;const e=d.querySelector("#svg-"+box+' [data-i="'+i+'"]'),r=e.getBoundingClientRect(),o=$("#f").getBoundingClientRect();let best=null,bd=1e9;for(let a=1;a<20;a++)for(let b=1;b<20;b++){const x=r.x+r.width*a/20,y=r.y+r.height*b/20;if(d.elementFromPoint(x,y)===e){const q=Math.hypot(a-10,b-10);if(q<bd){bd=q;best=[o.x+x,o.y+y]}}}return best};
</script>`;

(async () => {
  const edge = spawn(EDGE, ["--start-maximized", "--force-device-scale-factor=1.25", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--disable-features=CalculateNativeWinOcclusion", "--no-default-browser-check", `--remote-debugging-port=${PORT}`, `--user-data-dir=${path.join(TMP, "p")}`, "--hide-scrollbars", "--no-first-run", "--use-angle=d3d11", "--ignore-gpu-blocklist", "about:blank"], { stdio: "ignore" });
  let ws, cast = false, frames = [];
  try {
    let tab; for (let i = 0; i < 60 && !tab; i++) { await sleep(300); try { tab = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === "page"); } catch { /* 等待启动 */ } }
    if (!tab) throw Error("Edge 未启动");
    setTimeout(() => { console.error("超过时限, 已中止"); spawnSync("taskkill", ["/PID", String(edge.pid), "/T", "/F"], { stdio: "ignore" }); process.exit(1); }, +process.env.TB_LIMIT || 330000).unref();
    ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0; const wait = {}, errs = [];
    const cmd = (method, params = {}) => { const s = Date.now(); return new Promise((r, j) => { wait[++id] = { r, j, method, s: Date.now(), x: params.expression }; ws.send(JSON.stringify({ id, method, params })); }).finally(() => { const ms = Date.now() - s; if (process.env.TB_DEBUG && ms > 400) console.log("    慢", ms + "ms", method, (params.type || "") + (params.expression || "").slice(0, 70)); }); };
    ws.onmessage = m => {
      const d = JSON.parse(m.data);
      if (d.id) { const w = wait[d.id]; delete wait[d.id]; return d.error ? w.j(Error(w.method + ": " + d.error.message)) : w.r(d.result); }
      if (d.method === "Page.screencastFrame") {
        cmd("Page.screencastFrameAck", { sessionId: d.params.sessionId }).catch(() => {});
        if (cast) { const n = path.join(FR, String(frames.length).padStart(6, "0") + ".jpg"); fs.writeFileSync(n, Buffer.from(d.params.data, "base64")); frames.push({ n, t: d.params.metadata.timestamp }); }
      } else if (d.method === "Fetch.requestPaused") cmd("Fetch.fulfillRequest", { requestId: d.params.requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "text/html; charset=utf-8" }], body: Buffer.from(HOST).toString("base64") });
      else if (d.method === "Debugger.paused") { console.log("堆栈:", d.params.callFrames.slice(0, 14).map(c => `${c.functionName || "?"}@${c.url.split("/").pop().slice(0, 24)}:${c.location.lineNumber + 1}:${c.location.columnNumber}`).join(" < ")); cmd("Debugger.resume").catch(() => {}); }
      else if (d.method === "Runtime.exceptionThrown") errs.push((d.params.exceptionDetails.exception || {}).description || d.params.exceptionDetails.text);
    };
    const ev = async x => { const r = await cmd("Runtime.evaluate", { expression: x, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw Error("页面脚本: " + (r.exceptionDetails.exception || {}).description + "\n" + x); return r.result.value; };
    const until = async (x, ms = 20000) => { const s = Date.now(); while (Date.now() - s < ms) { if (await ev(`!!(${x})`).catch(() => false)) return; await sleep(150); } throw Error("等待超时: " + x); };
    const mouse = (type, x, y, o = {}) => Promise.race([cmd("Input.dispatchMouseEvent", { type, x, y, ...o }).catch(() => {}), sleep(type === "mouseMoved" ? 60 : 400)]); // 无头模式偶尔漏回确认, 不死等
    let px = 1100, py = 700;
    const move = async (x, y, ms = 650, o = {}) => {
      await ev(`cur(${x},${y},${ms})`); const s = Date.now(), x0 = px, y0 = py;
      for (;;) { const k = Math.min(1, (Date.now() - s) / ms), e = k * k * (3 - 2 * k); await mouse("mouseMoved", x0 + (x - x0) * e, y0 + (y - y0) * e, o); if (k === 1) break; await sleep(16); }
      px = x; py = y;
    };
    const dn = async () => { await ev(`document.querySelector("#cur").classList.add("dn")`); await mouse("mousePressed", px, py, { button: "left", buttons: 1, clickCount: 1 }); };
    const up = async () => { await mouse("mouseReleased", px, py, { button: "left", clickCount: 1 }); await ev(`document.querySelector("#cur").classList.remove("dn")`); };
    const clickAt = async (p, ms) => { if (!p) throw Error("找不到点击位置"); await move(p[0], p[1], ms); await sleep(120); await dn(); await sleep(90); await up(); };
    const D = "F().document", q = s => `${D}.querySelector(${JSON.stringify(s)})`;
    const click = async (x, ms) => clickAt(await ev(`at(${x})`), ms);
    const chip = (box, t) => click(`[...${D}.querySelectorAll("#${box} .chip")].find(e=>e.textContent===${JSON.stringify(t)})`, 480);
    const scrollTo = async (x, block = "center") => { await ev(`(${x}).scrollIntoView({behavior:"smooth",block:"${block}"})`); await sleep(850); };
    const cap = (i, t, p) => ev(`cap(${i},${JSON.stringify(t)},${JSON.stringify(p)})`);
    const drag = async (dx, dy, ms) => { await dn(); await move(px + dx, py + dy, ms, { button: "left", buttons: 1 }); await up(); };
    const wheel = async (n, dy) => { for (let i = 0; i < n; i++) { await mouse("mouseWheel", px, py, { deltaX: 0, deltaY: dy }); await sleep(330); } };
    const txt = s => ev(`${q(s)}.textContent`);
    const log = (k, v) => console.log(k + ":", v);

    await cmd("Page.enable"); await cmd("Runtime.enable");
    if (process.env.TB_DEBUG) { await cmd("Debugger.enable"); let shots = 0; setInterval(() => { const old = Object.values(wait).filter(w => w.method === "Runtime.evaluate" && Date.now() - w.s > 7000); if (old.length && shots < 3) { shots++; console.log("卡住:", (old[0].x || "").slice(0, 160)); cmd("Debugger.pause").catch(() => {}); } }, 3500).unref(); }
    await cmd("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: DPR, mobile: false });
    await cmd("Browser.grantPermissions", { origin: BASE, permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] }).catch(e => log("权限", e.message));
    await cmd("Fetch.enable", { patterns: [{ urlPattern: "*/__rec.html" }] });
    await cmd("Page.navigate", { url: BASE + "/__rec.html" });
    await until(`window.F && F().TB_GLOBE && ${q("#globe-canvas canvas")}`, 40000);
    log("显卡", await ev(`(()=>{const g=document.createElement("canvas").getContext("webgl"),e=g.getExtension("WEBGL_debug_renderer_info");return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):"?"})()`));
    await sleep(4000);
    cast = true; if (!process.env.TB_NOCAST) await cmd("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: W * DPR, maxHeight: H * DPR, everyNthFrame: 1 });
    const T0 = Date.now(), mark = n => log("  " + ((Date.now() - T0) / 1000).toFixed(1) + "s", n);

    // 0 封面 + 地球仪
    await cap(0, "从地球出发", "世界各国边界一览\n中国整体染红\n点击后镜头推进"); await sleep(2600);
    await ev(`document.querySelector("#cover").style.opacity=0`); await sleep(5200);
    const n0 = frames.length, s0 = Date.now();
    await click(q("#globe-canvas"), 900); await until(`${q("#screen-china")}.classList.contains("active")`);
    log("推进动画帧率", ((frames.length - n0) / (Date.now() - s0) * 1000).toFixed(1)); mark("全国图");

    // 1 全国图: 悬停 / 未开放提示 / 选城
    await cap(1, "选择目的地", "以城市边界划分，按热度着色\n鼠标悬停即凸显\n目前开放长三角 12 城"); await sleep(1500);
    for (const c of ["重庆", "北京", "成都"]) { const p = await ev(`cityAt("nation","${c}")`); if (!p) { log("未找到", c); continue; } await move(p[0], p[1], 750); await sleep(750); log("悬停", await txt("#hover-name")); }
    await clickAt([px, py], 50); await sleep(300); log("未开放提示", await txt("#toast")); await sleep(1300);
    for (const c of ["杭州", "上海"]) { const p = await ev(`cityAt("yrd","${c}")`); await move(p[0], p[1], 650); await sleep(550); }
    await clickAt(await ev(`cityAt("yrd","苏州")`), 600); await sleep(1100);
    await click(q("#btn-start"), 600); mark("城市图");

    // 2 城市图: 缩放 / 拖动 / 锁定
    await cap(2, "只看这座城", "星形是景点，颜色代表风格\n可缩放、可拖动\n视野锁定在本城范围内");
    await until(`${D}.querySelectorAll("#city-map .mk").length>10`); await sleep(2200);
    const m = await ev(`at(${q("#city-map")})`); await move(m[0] - 10, m[1] + 30, 600); await wheel(4, -120); await sleep(900);
    await drag(-110, -90, 900); await sleep(700); await wheel(5, 120); await sleep(1000);
    await click(q("#city-enter"), 700); mark("定制");

    // 3 参数
    await cap(3, "定制我的行程", "人数、天数、风格、范围自由组合\n风格和预算侧重各可选 2 项\n预算按人均计算，区间内自选"); await sleep(2600);
    await chip("chips-people", "3-4人"); await sleep(250); await chip("chips-people", "2人"); await sleep(250);
    await chip("chips-style", "自然"); await sleep(450);
    await ev(`(()=>{const s=${q("#sel-start")};s.focus()})()`); await chip("chips-focus", "美食"); await sleep(500);
    await ev(`(()=>{const b=${q("#params-body")};b.scrollTo({top:b.scrollHeight,behavior:"smooth"})})()`); await sleep(900);
    const sl = await ev(`(()=>{const e=${q("#budget-slider")},r=e.getBoundingClientRect(),o=document.querySelector("#f").getBoundingClientRect(),k=e.value/1000;return [o.x+r.x+14+(r.width-28)*k,o.y+r.y+r.height/2,r.width]})()`);
    await move(sl[0], sl[1], 600); await drag(sl[2] * 0.3, 0, 1100); await sleep(250); await drag(-sl[2] * 0.45, 0, 1100); await sleep(400);
    await click(`[...${D}.querySelectorAll("#budget-presets button")][1]`, 600); await sleep(900); log("预算", await txt("#budget-cur"));
    await click(q("#btn-gen"), 600); await until(`${q("#screen-routes")}.classList.contains("active")`); mark("总览");

    // 4 三条线路
    await cap(4, "一次生成三条线路", "每条都有线路图和人均价格\n星形景点、圆形美食\n五边形酒店、矩形起终点"); await sleep(3200);
    await scrollTo(q('.card[data-p="1"]')); await sleep(900); await scrollTo(q('.card[data-p="2"]')); await sleep(1100); await scrollTo(q('.card[data-p="0"]'), "end");
    await click(q('.card[data-p="0"] .card-b'), 600); await sleep(3300);
    log("线路A", (await ev(`${q(".sum")}.innerText`)).replace(/\n+/g, " | ")); mark("每日");

    // 5 每日联动
    await cap(5, "行程与地图联动", "点某一天，当天线路标红\n点景点或餐厅，展开简介并亮起\n点某段路，显示方式和时长");
    const day = '.day[data-d="1"]';
    await scrollTo(q(day), "start"); await click(q(day + " .day-h"), 600); await sleep(2600); log("当日", await txt("#live-map-tip"));
    const row = t => `[...${D}.querySelectorAll('${day} .act')].find(e=>e.querySelector(".act-c").textContent&&(${t}))`;
    const spot = `[...${D}.querySelectorAll('${day} .act')][1]`, food = `[...${D}.querySelectorAll('${day} .act')][2]`, leg = `[...${D}.querySelectorAll('${day} .leg')][2]`;
    for (const [n, x] of [["景点", spot], ["美食", food], ["路段", leg]]) { await scrollTo(x); await click(x, 550); await sleep(2700); log(n, await txt("#live-map-tip")); }
    const lm = await ev(`at(${q("#live-map")})`); await move(lm[0], lm[1], 500); await wheel(2, 120); await drag(60, 30, 600); await sleep(700); mark("导出");

    // 6 导出 (右侧面板内容来自真实剪贴板)
    await cap(6, "一键导出", "单日或全程数据都能导出\n含时间、地点、坐标和费用\n附高德链接，可在手机上打开");
    const clip = async t => { const s = await ev(`(async()=>{F().focus();return await F().navigator.clipboard.readText()})()`).catch(e => "读取失败 " + e.message); await ev(`(()=>{const c=document.querySelector("#clip");c.querySelector("b").textContent=${JSON.stringify(t)};c.querySelector("pre").textContent=${JSON.stringify(s)};c.classList.add("on");document.querySelector("#r").style.opacity=0})()`); return s; };
    await scrollTo(q(day + " .day-export")); await click(q(day + " .day-export"), 600); await sleep(250); log("导出提示", await txt("#toast"));
    log("剪贴板", (await clip("剪贴板内容 · 单日")).slice(0, 120).replace(/\n/g, " / ")); await sleep(3800);
    await click(q("#export-all"), 700); await sleep(250); log("导出提示", await txt("#toast"));
    log("全程字数", (await clip("剪贴板内容 · 全程")).length); await sleep(3600);
    await ev(`document.querySelector("#clip").classList.remove("on");document.querySelector("#r").style.opacity=1`); mark("跨城");

    // 7 高铁跨城
    await cap(7, "高铁跨城", "打开“高铁跨城”\n行程自动串联周边城市\n起点和终点仍在所选城市");
    await click(q("#routes-back"), 700); await sleep(500); await scrollTo(q("#chips-scope")); await chip("chips-scope", "高铁跨城"); await sleep(600);
    await click(q("#btn-gen"), 600); await until(`${q("#screen-routes")}.classList.contains("active")&&!${q(".sum")}`); await sleep(2600);
    await click(q('.card[data-p="0"] .card-b'), 600); await until(q(".sum")); await sleep(3000);
    const hs = `[...${D}.querySelectorAll(".leg")].find(e=>e.textContent.includes("高铁"))`; await scrollTo(hs); await click(hs, 600); await sleep(3600);
    log("跨城", await txt("#live-map-tip")); log("线路", (await ev(`${q(".sum")}.innerText`)).replace(/\n+/g, " | "));

    await ev(`(()=>{const c=document.querySelector("#cover");c.querySelector("p").textContent="选城市 · 定预算 · 出线路\\n感谢观看";c.style.opacity=1})()`); await sleep(3200);
    cast = false; await cmd("Page.stopScreencast"); mark("结束"); log("页面报错", errs.length ? errs.slice(0, 5) : "无");
  } finally { try { ws && ws.close(); } catch { /* 忽略 */ } spawnSync("taskkill", ["/PID", String(edge.pid), "/T", "/F"], { stdio: "ignore" }); }

  const list = frames.map((f, i) => `file '${f.n.replace(/\\/g, "/")}'\nduration ${Math.max(0.001, i + 1 < frames.length ? frames[i + 1].t - f.t : 0.5).toFixed(4)}`).join("\n");
  fs.writeFileSync(path.join(TMP, "list.txt"), list);
  console.log("总帧数", frames.length);
  const r = spawnSync("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", path.join(TMP, "list.txt"), "-vf", "scale=1920:1080:flags=lanczos,fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-movflags", "+faststart", OUT], { encoding: "utf8" });
  if (r.status) throw Error("ffmpeg: " + r.stderr);
  await sleep(500); try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* 临时目录由系统清理 */ }
  console.log("完成", OUT, (fs.statSync(OUT).size / 1e6).toFixed(1) + "MB");
})().catch(e => { console.error("失败", e); process.exit(1); });
