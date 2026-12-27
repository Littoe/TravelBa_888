// ============ 地图: 全国固定图 / 城市图 / 唯一可动地图 / 线路图片 ============
(function () {
  const CFG = window.TB_CFG, $ = id => document.getElementById(id);
  const BLUE = "#2f6ff0", RED = "#ff2d2d";
  const hotColor = h => CFG.hotColors[h - 1];
  const styleColor = s => (CFG.styles.find(x => x.key === s) || {}).color;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // 标记形状: 景点=星 美食=圆 酒店=五边形 始终点/车站=矩形
  function shape(type, color, x = 12, y = 12, k = 1) {
    const a = `fill="${color}" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"`;
    const poly = (n, r, r2) => Array.from({ length: n }, (_, i) => { const q = -Math.PI / 2 + i * 2 * Math.PI / n, R = (r2 && i % 2 ? r2 : r) * k; return (x + R * Math.cos(q)).toFixed(1) + "," + (y + R * Math.sin(q)).toFixed(1); }).join(" ");
    if (type === "景点") return `<polygon points="${poly(10, 10.5, 4.8)}" ${a}/>`;
    if (type === "美食") return `<circle cx="${x}" cy="${y}" r="${7 * k}" ${a}/>`;
    if (type === "酒店") return `<polygon points="${poly(5, 9.5)}" ${a}/>`;
    return `<rect x="${x - 7 * k}" y="${y - 7 * k}" width="${14 * k}" height="${14 * k}" ${a}/>`;
  }
  const icon = (type, color) => `<svg class="ico" viewBox="0 0 24 24">${shape(type, color)}</svg>`;
  const colorOf = (st, plan) => st.type === "景点" ? styleColor(st.style) || plan.color : plan.color;

  // ============ 屏 2: 固定比例市级地图 ============
  function svgMap(g, id) {
    const paths = g.cities.map((c, i) => `<path class="cty${c.o ? " open" : ""}" data-i="${i}" d="${c.d}" fill="${hotColor(c.h)}"/>`).join("");
    const names = id === "yrd" ? g.cities.filter(c => c.o).map(c => { const o = { 常州: [-34, 14], 无锡: [0, -40], 苏州: [26, 12] }[c.n] || [0, 0]; return `<text x="${c.c[0] + o[0]}" y="${c.c[1] + o[1]}">${c.n}</text>`; }).join("") : "";
    return `<svg id="svg-${id}" viewBox="0 0 ${g.w} ${g.h}" preserveAspectRatio="xMidYMid meet">
      <clipPath id="cp-${id}"><path d="${g.prov}"/></clipPath>
      <g>${paths}</g>
      <g clip-path="url(#cp-${id})"><path class="lake" d="${g.lake}"/><path class="river" d="${g.river}"/></g>
      <path class="prov" d="${g.prov}"/><path class="dash" d="${g.dash}"/><path class="hi" d=""/>${names}</svg>`;
  }
  let picked = null;
  function initChina() {
    if ($("svg-nation")) return;
    const G = window.TB_GEO;
    $("map-nation").innerHTML = svgMap(G.nation, "nation");
    $("map-yrd").innerHTML = svgMap(G.yrd, "yrd");
    $("china-legend").innerHTML = "冷" + CFG.hotColors.map(c => `<i style="background:${c}"></i>`).join("") + "热";
    [["map-nation", G.nation], ["map-yrd", G.yrd]].forEach(([box, g]) => {
      const el = $(box), hi = el.querySelector(".hi"), of = e => e.target.dataset && e.target.dataset.i != null ? g.cities[e.target.dataset.i] : null;
      el.addEventListener("mousemove", e => { const c = of(e); hi.setAttribute("d", c ? c.d : ""); if (c) $("hover-name").textContent = `${c.n} · 热度 ${c.h}/5${c.o ? "" : "（未开放）"}`; });
      el.addEventListener("mouseleave", () => { hi.setAttribute("d", ""); $("hover-name").textContent = picked || "请选择一座城市"; });
      el.addEventListener("click", e => {
        const c = of(e); if (!c) return;
        if (!c.o) return window.TB_UI.toast(c.n + " 暂未开放，本 demo 仅支持长三角 12 城");
        picked = c.n; window.TB_STATE.city = window.TB_ENGINE.cityOf(c.n);
        document.querySelectorAll(".cty.sel").forEach(x => x.classList.remove("sel"));
        [["#svg-nation", G.nation], ["#svg-yrd", G.yrd]].forEach(([q, k]) => document.querySelector(`${q} [data-i="${k.cities.findIndex(x => x.n === c.n)}"]`).classList.add("sel"));
        $("hover-name").textContent = c.n; $("btn-start").classList.add("on");
      });
    });
  }

  // ============ 高德地图公共部分: 视野锁定 + 城市外遮罩 ============
  const rings = names => names.flatMap(n => window.TB_BOUNDARY[n]);
  function boundsOf(pts) {
    const x = pts.map(p => p[0]), y = pts.map(p => p[1]);
    return new AMap.Bounds([Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]);
  }
  function lockTo(map, names) {
    const rs = rings(names);
    map.clearLimitBounds(); map.setZooms([3, 18]);
    const b = boundsOf(rs.flat());
    map.setBounds(b, true, [8, 8, 8, 8]);
    map.setZooms([Math.max(3, Math.floor(map.getZoom() * 10) / 10 - 0.1), 18]);
    map.setLimitBounds(b);
    map.add(new AMap.Polygon({ path: [[[60, 5], [150, 5], [150, 58], [60, 58]], ...rs], fillColor: "#eef1f6", fillOpacity: 0.96, strokeWeight: 0, strokeOpacity: 0, zIndex: 10, bubble: true }));
    rs.forEach(r => map.add(new AMap.Polyline({ path: r.concat([r[0]]), strokeColor: "#ff5a2e", strokeWeight: 2, strokeOpacity: .8, zIndex: 11, bubble: true })));
  }
  const mkEl = (type, color, name) => `<div class="mk" title="${esc(name)}">${icon(type, color)}</div>`;

  let cityMap = null;
  function initCity(city) {
    $("city-name").textContent = city.name; $("city-hot").textContent = "热度 " + city.hot + "/5";
    window.TB_AMAP.load(A => {
      if (!A) { $("city-map").textContent = "地图未加载：请检查网络，或在 js/config.local.js 填入高德密钥"; return; }
      if (!cityMap) cityMap = new A.Map("city-map", { zoom: 10, center: city.center, rotateEnable: false });
      cityMap.clearMap(); lockTo(cityMap, [city.name]);
      window.TB_POI.pois[city.name].filter(p => p.t === "景点").forEach(p =>
        cityMap.add(new A.Marker({ position: p.loc, content: mkEl("景点", styleColor(p.s) || "#ff4f7e", p.n), offset: new A.Pixel(-11, -11), zIndex: 20 + p.hot })));
    });
  }

  // ============ 屏 5: 唯一的可动地图 ============
  let live = null, segs = [], marks = [], tip = null, plan = null;
  const cap = t => { $("live-map-tip").textContent = t; };
  function liveInit(city) {
    plan = null; segs = []; marks = []; tip = null;
    window.TB_AMAP.load(A => {
      if (!A) { cap("地图未加载：请检查网络，或在 js/config.local.js 填入高德密钥"); return; }
      if (!live) live = new A.Map("live-map", { zoom: 10, center: city.center, rotateEnable: false });
      live.clearMap(); lockTo(live, [city.name]);
    });
    cap("点击下方 A / B / C 查看线路");
  }
  function livePlan(p) {
    plan = p; segs = []; marks = []; tip = null;
    window.TB_AMAP.load(A => {
      if (!A) return;
      live.clearMap(); lockTo(live, [...new Set(p.seq)]);
      const seen = {};
      p.dayList.forEach((d, di) => d.items.forEach(x => {
        if (x.k === "leg") {
          const line = new A.Polyline({ path: [x.a, x.b], strokeColor: BLUE, strokeWeight: 5, strokeOpacity: .85, zIndex: 50, showDir: true, strokeStyle: x.mode === "高铁" ? "dashed" : "solid", lineJoin: "round", lineCap: "round" });
          line.on("click", () => liveLeg(x.id)); live.add(line); segs.push({ di, x, line });
        } else {
          const k = x.loc.join(); let m = seen[k];
          if (!m) { m = seen[k] = new A.Marker({ position: x.loc, content: mkEl(x.type, colorOf(x, p), x.name), offset: new A.Pixel(-11, -11), zIndex: 100 }); live.add(m); }
          marks.push({ di, x, m });
        }
      }));
      liveReset();
    });
  }
  function paintSegs(on) {
    segs.forEach(s => { const o = on(s); s.line.setOptions({ strokeColor: o ? RED : BLUE, strokeWeight: o ? 7 : 5, strokeOpacity: o ? 1 : .55, zIndex: o ? 60 : 50 }); });
  }
  function lit(m) { document.querySelectorAll("#live-map .mk.lit").forEach(e => e.classList.remove("lit")); if (m) { const c = m.getContentDom ? m.getContentDom() : null, e = c && (c.classList.contains("mk") ? c : c.querySelector(".mk")); if (e) e.classList.add("lit"); } }
  function clearTip() { if (tip) { live.remove(tip); tip = null; } }
  function fit(list) { live.setFitView(list, false, [30, 44, 36, 36], 15); }
  function liveReset() {
    if (!live || !plan) return;
    clearTip(); lit(); paintSegs(() => false); segs.forEach(s => s.line.setOptions({ strokeOpacity: .85 }));
    fit(segs.map(s => s.line)); cap(`线路 ${plan.name} 总览`);
  }
  function liveDay(di) {
    if (!live) return;
    clearTip(); lit(); paintSegs(s => s.di === di); fit(segs.filter(s => s.di === di).map(s => s.line));
    cap(`Day ${di + 1} · ${plan.dayList[di].city} · 交通共 ${plan.dayList[di].transit}min`);
  }
  function label(pos, text) { clearTip(); tip = new AMap.Text({ text: esc(text), position: pos, anchor: "bottom-center", offset: new AMap.Pixel(0, -14), zIndex: 200, style: { background: RED, color: "#fff", border: "none", "border-radius": "10px", padding: "3px 9px", "font-size": "12px", "font-family": "DouYu,sans-serif" } }); live.add(tip); }
  function liveStop(id) {
    if (!live) return;
    const s = marks.find(m => m.x.id === id); if (!s) return;
    paintSegs(q => q.di === s.di); lit(s.m); label(s.x.loc, s.x.name); live.setZoomAndCenter(Math.max(13, Math.min(15, live.getZoom())), s.x.loc);
    cap(s.x.name);
  }
  function liveLeg(id) {
    if (!live) return;
    const s = segs.find(m => m.x.id === id); if (!s) return;
    lit(); paintSegs(q => q === s); label([(s.x.a[0] + s.x.b[0]) / 2, (s.x.a[1] + s.x.b[1]) / 2], `${s.x.mode} ${s.x.min}min`); fit([s.line]);
    cap(`${s.x.mode} ${s.x.min}min · 约 ${s.x.km}km`);
  }

  // ============ 线路图片: 高德静态素图 + 按同一墨卡托投影叠加的线路/形状标记 ============
  const IW = 640, IH = 320;
  function picture(p, di) {
    const items = (di == null ? p.dayList : [p.dayList[di]]).flatMap(d => d.items), S = items.filter(x => x.k === "stop");
    const wx = l => (l + 180) / 360, wy = b => (1 - Math.asinh(Math.tan(b * Math.PI / 180)) / Math.PI) / 2;
    const X = S.map(s => wx(s.loc[0])), Y = S.map(s => wy(s.loc[1]));
    const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    let z = 15; while (z > 5 && ((x1 - x0) * 256 * 2 ** z > IW - 70 || (y1 - y0) * 256 * 2 ** z > IH - 60)) z--;
    const k = 256 * 2 ** z, P = l => [((wx(l[0]) - cx) * k + IW / 2).toFixed(1), ((wy(l[1]) - cy) * k + IH / 2).toFixed(1)];
    const lng = cx * 360 - 180, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * cy))) * 180 / Math.PI;
    const url = `https://restapi.amap.com/v3/staticmap?key=${CFG.srvKey}&location=${lng.toFixed(6)},${lat.toFixed(6)}&zoom=${z - 1}&size=${IW}*${IH}`;
    const lines = items.filter(x => x.k === "leg").map(x => { const a = P(x.a), b = P(x.b); return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"${x.mode === "高铁" ? ' stroke-dasharray="12 9"' : ""}/>`; }).join("");
    const seen = {}, mk = S.filter(s => !seen[s.loc] && (seen[s.loc] = 1)).map(s => { const q = P(s.loc); return shape(s.type, colorOf(s, p), +q[0], +q[1], 1.25); }).join("");
    return `<div class="pic"><img data-src="${esc(url)}" alt="线路图"><svg viewBox="0 0 ${IW} ${IH}"><g stroke="${BLUE}" stroke-width="5" stroke-linecap="round" opacity=".88">${lines}</g>${mk}</svg></div>`;
  }
  // 静态图接口有并发限制: 串行加载 + 失败重试
  let chain = Promise.resolve();
  function loadPics(root) {
    root.querySelectorAll("img[data-src]").forEach(img => {
      const src = img.dataset.src; img.removeAttribute("data-src");
      if (!CFG.srvKey) return img.parentNode.classList.add("nobase"); // 未填密钥: 只显示线路和标记
      chain = chain.then(async () => {
        for (let i = 0; i < 4 && img.isConnected; i++) {
          const ok = await new Promise(r => { img.onload = () => r(true); img.onerror = () => r(false); img.src = src + (i ? "&_r=" + i : ""); });
          await new Promise(r => setTimeout(r, ok ? 120 : 600 * (i + 1)));
          if (ok) return;
        }
        if (img.isConnected) img.parentNode.classList.add("nobase");
      });
    });
  }

  window.TB_MAPS = { initChina, initCity, liveInit, livePlan, liveReset, liveDay, liveStop, liveLeg, picture, loadPics, icon, colorOf, esc };
})();
