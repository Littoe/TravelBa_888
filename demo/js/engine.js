// ============ 行程生成引擎 ============
// 时间单位: 当天 0 点起的分钟; 费用单位: 元/人
(function () {
  const D = () => window.TB_POI;
  const BUF = 15; // 规则 8: 每个动作前后各留 15min
  const rnd = n => Math.floor(Math.random() * n);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const up5 = x => Math.ceil(x / 5) * 5, dn5 = x => Math.floor(x / 5) * 5;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const cityOf = n => D().cities.find(c => c.name === n);
  const fmtTime = m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(Math.round(m % 60)).padStart(2, "0");

  function dist(a, b) {
    const r = Math.PI / 180, x = (b[0] - a[0]) * r * Math.cos((a[1] + b[1]) / 2 * r), y = (b[1] - a[1]) * r;
    return 6371 * Math.sqrt(x * x + y * y);
  }

  // ---- 交通估算 (直线距离 x1.3 绕行系数, 非实时路况) ----
  function leg(a, b, p) {
    const km = dist(a, b) * 1.3, cars = Math.ceil(p.people / 4) / p.people;
    let mode, min, cost;
    if (km <= 1.3) { mode = "步行"; min = km / 4.5 * 60; cost = 0; }
    else if (km > 18 && p.people >= 3) { mode = "开车"; min = 8 + km / 45 * 60; cost = km * 0.8 * cars; }
    else if (km > 30 || km < 4 || p.rich) { mode = "打车"; min = 6 + km / (km > 18 ? 42 : 27) * 60; cost = (14 + Math.max(0, km - 3) * 2.7) * cars; }
    else { mode = "公交地铁"; min = 10 + km / 28 * 60; cost = 2 + km * 0.2; }
    return { mode, min: Math.max(3, Math.round(min)), km: +km.toFixed(1), cost: Math.round(cost) };
  }
  function hsr(a, b) {
    const km = dist(a, b) * 1.15;
    return { mode: "高铁", min: Math.round(12 + km / 200 * 60), km: Math.round(km), cost: Math.round(km * 0.46) };
  }

  // ---- 预算: 只用各城市预先算好的分档统计 (q), 不遍历 POI ----
  const share = people => Math.ceil(people / 2) / people;          // 2 人 1 间, 折算到人均
  const count = days => ({ spots: days * 3 - 2, meals: days * 2 - 1, nights: days - 1 });
  function budgetRange(city, days, people) {
    const q = cityOf(city).q, n = count(days), s = share(people);
    const calc = (k, i) => n.spots * q.spot.at(i)[k] + n.nights * q.hotel.at(i)[k] * s + n.meals * q.food.at(i)[k];
    return { min: Math.ceil(calc("min", 0)), max: Math.ceil(calc("max", -1)) };
  }
  function spotAvg(q, t) {
    let sum = 0, n = 0;
    q.spot.slice(0, t + 1).forEach(x => { sum += x.avg * x.n; n += x.n; });
    return n ? sum / n : 0;
  }
  function estimate(city, days, people, t) {
    const q = cityOf(city).q, n = count(days);
    return n.spots * spotAvg(q, t.spot) + n.nights * q.hotel[t.hotel].avg * share(people) + n.meals * q.food[t.food].avg;
  }
  // 在 3x7x5 个档位组合里找最贴合预算与侧重点的一组
  function chooseTiers(p) {
    const f = p.focus || [], key = { 景点: "spot", 美食: "food", 酒店: "hotel" }, on = f.map(x => key[x]);
    const q = cityOf(p.city).q;
    let best = null;
    for (let hotel = 0; hotel < 5; hotel++) for (let food = 0; food < 7; food++) for (let spot = 0; spot < 3; spot++) {
      if (!q.hotel[hotel].n || !q.food[food].n) continue;
      const t = { hotel, food, spot }, e = estimate(p.city, p.days, p.people, t), gap = (p.budget - e) / p.budget;
      const lv = { hotel: hotel / 4, food: food / 6, spot: spot / 2 }, ks = ["hotel", "food", "spot"];
      const avg = ks2 => ks2.reduce((s, k) => s + lv[k], 0) / (ks2.length || 1);
      const off = ks.filter(k => !on.includes(k));
      const shape = on.length ? Math.max(0, 0.35 - (avg(on) - Math.max(0, ...off.map(k => lv[k])))) : Math.max(...ks.map(k => lv[k])) - Math.min(...ks.map(k => lv[k]));
      const score = (gap < 0 ? -gap * 4 : gap) + shape * 0.45;
      if (!best || score < best.score) best = { score, t };
    }
    return best.t;
  }

  // ---- 城市序列: 起终点都在所选城市, 跨城时中间插入高铁可达城市 ----
  function citySeq(p) {
    const A = p.city, n = p.days;
    if (!p.cross) return Array(n).fill(A);
    const a = cityOf(A);
    const near = shuffle(D().cities.filter(c => c.name !== A && hsr(a.rail.loc, c.rail.loc).min <= 75)
      .sort((x, y) => dist(a.rail.loc, x.rail.loc) - dist(a.rail.loc, y.rail.loc)).slice(0, 5)).map(c => c.name);
    const B = near[0] || A, C = near[1] || B;
    return n === 3 ? [A, B, A] : n === 5 ? [A, A, B, B, A] : [A, A, B, B, C, C, A];
  }

  // ---- 单个景点为单位的随机抽取 ----
  const match = (s, style) => style === "热门" ? s.hot === 3 : s.s === style;
  function labels(p) {
    const T = count(p.days).spots, L = [];
    if (p.styles.length === 1) for (let i = 0; i < Math.ceil(T * 0.4); i++) L.push(p.styles[0]);
    else p.styles.forEach(s => { for (let i = 0; i < Math.ceil(T * 0.2); i++) L.push(s); });
    for (let i = 0, h = Math.round(T * 0.4); i < h && L.length < T; i++) L.push("热门");
    while (L.length < T) L.push("*");
    return shuffle(L);
  }

  function build(p, tiers, avoid, strict) {
    const n = p.days, seq = citySeq(p), used = new Set(), L = labels(p), pc = { spot: 0, food: 0, hotel: 0, trans: 0 };
    const pool = (c, t) => D().pois[c].filter(x => x.t === t);
    const s = share(p.people);

    // 同城连住同一家酒店
    const hotels = [];
    for (let i = 0; i < n - 1; i++) {
      if (i && seq[i] === seq[i - 1]) { hotels.push(hotels[i - 1]); continue; }
      const ctr = cityOf(seq[i]).core;
      let c = [];
      for (let w = 0; w < 5 && !c.length; w++) c = pool(seq[i], "酒店").filter(h => Math.abs(h.pl - 1 - tiers.hotel) === w && (w === 0 || h.pl - 1 < tiers.hotel || w > 1));
      const nearC = c.filter(h => dist(h.loc, ctr) < 8); // 优先市中心 8km 内, 减少往返
      if (nearC.length > 2) c = nearC;
      hotels.push(c.sort((x, y) => dist(x.loc, ctr) - dist(y.loc, ctr)).slice(0, 10)[rnd(Math.min(10, c.length))]);
    }

    const dayList = [];
    for (let i = 0; i < n; i++) {
      const first = i === 0, last = i === n - 1, city = seq[i], C = cityOf(city), items = [];
      let loc, end, transit = 0;
      const add = x => { x.id = i + "-" + items.length; items.push(x); };
      const arr = to => { const l = leg(loc, to, p); return { l, t: up5(end + BUF + l.min + BUF) }; };
      const visit = (type, o, a, start, stay, cost) => {
        add({ k: "leg", ...a.l, a: loc, b: o.loc, depart: start - BUF - a.l.min });
        add({ k: "stop", type, name: o.n, loc: o.loc, start, stay, cost: Math.round(cost || 0), note: o.note || "", style: o.s, r: o.r, est: o.est, hot: o.hot });
        transit += a.l.min; pc.trans += a.l.cost; loc = o.loc; end = start + stay;
      };
      const spotFits = fits => {
        const all = pool(city, "景点").filter(x => !used.has(x.n));
        const okT = (x, k) => x.tl - 1 <= Math.max(tiers.spot, k); // tl 从 1 起, 1=免费; 所选风格可放宽到第 2 档
        const paid = (p.focus || []).includes("景点");
        // 先按当前名额的风格找; 找不到就换下一个名额; 都不行再放开风格
        const order = [...new Set(L)];
        if (strict) order.sort((a, b) => p.styles.includes(b) - p.styles.includes(a)); // 重试时优先满足所选风格占比
        for (const want of [...order, "*"]) {
          let c = shuffle(all.filter(x => want === "*" ? okT(x, 0) : match(x, want) && okT(x, p.styles.includes(want) ? 1 : 0)))
            .sort((x, y) => avoid.has(x.n) - avoid.has(y.n) || (paid ? (y.tl + y.hot) - (x.tl + x.hot) : 0)).slice(0, 24)
            .map(x => ({ x, a: arr(x.loc) })).filter(o => o.a.l.min <= (first || last ? 85 : 60) && fits(o));
          if (!c.length) continue;
          c = c.slice(0, 5).sort((u, v) => u.a.l.min - v.a.l.min); // 随机样本中取较近者, 避免折返
          const o = c[rnd(Math.min(2, c.length))], at = L.indexOf(want);
          L.splice(at < 0 ? 0 : at, 1); used.add(o.x.n); return o;
        }
        return null;
      };
      const foodNear = (latest, at) => {
        const from = at || loc;
        for (let w = 0; w < 7; w++) {
          const c = pool(city, "美食").filter(x => !used.has(x.n) && x.pl - 1 <= tiers.food + (w > 2 ? 1 : 0) && x.pl - 1 >= tiers.food - w)
            .map(x => ({ x, d: dist(from, x.loc) })).sort((u, v) => u.d - v.d).slice(0, 6).filter(o => o.d < 6 + w * 3);
          for (const o of shuffle(c)) if (at || arr(o.x.loc).t <= latest) return o.x;
        }
        // 机场/车站离市区远: 改找赶得上饭点、且最靠近市中心的餐厅
        const c = at ? [] : pool(city, "美食").filter(x => !used.has(x.n) && x.pl - 1 <= tiers.food + 1 && arr(x.loc).t <= latest)
          .sort((x, y) => dist(x.loc, C.core) - dist(y.loc, C.core)).slice(0, 5);
        return c.length ? c[rnd(c.length)] : null;
      };
      const eat = (f, start, stay) => { used.add(f.n); visit("美食", f, arr(f.loc), start, stay, f.price); pc.food += f.price; };
      const see = (o, stay) => { visit("景点", o.x, o.a, o.a.t, stay, o.x.price); pc.spot += o.x.price; };
      const lo = x => Math.max(40, dn5(x.d * 0.6)), hi = x => Math.min(240, dn5(x.d * 1.5));

      // 1) 出发
      if (first) {
        const st = p.start === "机场" ? C.airport : C.rail;
        loc = st.loc; end = 600;
        add({ k: "stop", type: "起点", name: st.name, loc, start: 600, stay: 0, cost: 0, note: "行程起点" });
      } else {
        const h = hotels[i - 1], cross = seq[i - 1] !== city;
        loc = h.loc; end = cross ? 480 : 480 + rnd(3) * 15;
        add({ k: "stop", type: "酒店", name: h.n, loc, start: end, stay: 0, cost: 0, note: "从酒店出发", leave: 1 });
        if (cross) {
          const from = cityOf(seq[i - 1]).rail, to = C.rail;
          const a = arr(from.loc);
          visit("车站", { n: from.name, loc: from.loc, note: "候车 · 高铁前往" + city }, a, a.t, 15, 0);
          const h2 = hsr(from.loc, to.loc);
          visit("车站", { n: to.name, loc: to.loc, note: "抵达" + city }, { l: h2 }, up5(end + BUF + h2.min + BUF), 0, 0);
        }
        // 2) 上午景点, 停留时长向午餐窗口 11-12 点对齐
        const o = spotFits(o => o.a.t + lo(o.x) + 2 * BUF + 10 <= 720);
        if (o) {
          const f = foodNear(0, o.x.loc), m = f ? leg(o.x.loc, f.loc, p).min : 15;
          const latest = dn5(720 - 2 * BUF - m - o.a.t), early = up5(660 - 2 * BUF - m - o.a.t);
          see(o, clamp(clamp(o.x.d, early, latest), 40, hi(o.x)));
        }
      }
      // 3) 午餐
      const lf = foodNear(720);
      if (lf) eat(lf, Math.max(660, arr(lf.loc).t), last ? 60 : 75);
      // 4) 下午
      const term = p.end === "机场" ? C.airport : C.rail;
      if (last) {
        const o = spotFits(o => o.a.t + lo(o.x) + 2 * BUF + leg(o.x.loc, term.loc, p).min + 5 <= 960);
        if (o) see(o, clamp(o.x.d, 40, Math.min(hi(o.x), dn5(955 - 2 * BUF - leg(o.x.loc, term.loc, p).min - o.a.t))));
        const a = arr(term.loc);
        visit("终点", { n: term.name, loc: term.loc, note: "行程终点" }, a, a.t, 0, 0);
      } else {
        for (let k = 0; k < 3 && end < 950; k++) {
          const o = spotFits(o => o.a.t + lo(o.x) + 2 * BUF + 20 <= 1120);
          if (!o) break;
          let stay = Math.min(o.x.d, 1075 - o.a.t); // 留出去晚餐的路程
          if (k >= 1 || o.a.t + stay > 930) stay = Math.max(stay, Math.min(hi(o.x), 1005 - o.a.t)); // 补足到晚餐窗口
          see(o, clamp(dn5(stay), 40, 240));
        }
        // 5) 晚餐 17-19 点
        const df = foodNear(1140);
        if (df) eat(df, Math.max(1035, arr(df.loc).t), 75);
        // 6) 19-22 点回酒店
        const h = hotels[i], a = arr(h.loc);
        visit("酒店", { ...h, note: h.note + " · 房费按 2 人 1 间折算人均" }, a, Math.max(1140, a.t), 0, h.price * s);
        pc.hotel += h.price * s;
      }
      const cnt = {};
      items.forEach(x => { if (x.type === "景点") cnt[x.style] = (cnt[x.style] || 0) + 1; });
      const theme = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || p.styles.includes(b) - p.styles.includes(a))[0] || p.styles[0];
      dayList.push({ city, items, transit, theme });
    }
    Object.keys(pc).forEach(k => pc[k] = Math.round(pc[k]));
    const plan = { ...p, seq, dayList, tiers, pc, perCapita: pc.spot + pc.food + pc.hotel };
    const sp = stops(plan).filter(x => x.type === "景点");
    plan.styleShare = p.styles.map(st => ({ st, v: sp.filter(x => match({ s: x.style, hot: x.hot }, st)).length / (sp.length || 1) }));
    return plan;
  }

  const stops = plan => plan.dayList.flatMap(d => d.items.filter(x => x.k === "stop"));

  // ---- 规则自检: 返回违反项列表 ----
  function check(plan) {
    const bad = [], seen = new Set(), n = plan.days;
    plan.dayList.forEach((d, i) => {
      const S = d.items.filter(x => x.k === "stop"), say = m => bad.push(`D${i + 1} ${m}`), meals = S.filter(x => x.type === "美食");
      const lunch = meals[0], dinner = meals[1];
      if (!lunch || lunch.start < 660 || lunch.start > 720) say("午餐不在 11-12 点");
      if (i < n - 1) {
        if (!dinner || dinner.start < 1020 || dinner.start > 1140) say("晚餐不在 17-19 点");
        const h = S[S.length - 1];
        if (h.type !== "酒店" || h.start < 1140 || h.start > 1320) say("未在 19-22 点回酒店");
        meals.forEach(m => { if (m.stay < 60 || m.stay > 90) say("用餐时长越界"); });
      } else if (S[S.length - 1].type !== "终点" || S[S.length - 1].start > 960) say("超过 16 点抵达终点");
      if (i === 0 ? S[0].start !== 600 : S[0].start < 480 || S[0].start > 600) say("出发时间越界");
      if (d.transit > (plan.styles.includes("自然") ? 300 : 240)) say("交通超时");
      if (!S.some(x => x.type === "景点")) say("无景点");
      S.forEach(x => {
        if (x.type === "景点" && (x.stay < 40 || x.stay > 240)) say("停留越界 " + x.name);
        if (x.type === "景点" || x.type === "美食") { if (seen.has(x.name)) say("重复 " + x.name); seen.add(x.name); }
      });
      d.items.forEach((x, j) => {
        if (x.k !== "leg") return;
        const a = d.items[j - 1], b = d.items[j + 1];
        if (x.depart - (a.start + a.stay) < BUF || b.start - (x.depart + x.min) < BUF) say("缺少 15min 缓冲 " + b.name);
      });
    });
    const need = plan.styles.length === 1 ? 0.4 : 0.2;
    plan.styleShare.forEach(x => { if (x.v < need - 1e-9) bad.push(`${x.st} 占比 ${Math.round(x.v * 100)}% 不足`); });
    if (plan.perCapita > plan.budget) bad.push("超预算 " + (plan.perCapita - plan.budget));
    return bad;
  }

  function generate(p) {
    p = { ...p, styles: p.styles.length ? p.styles : ["热门"] };
    const base = chooseTiers(p), out = [], avoid = new Set();
    p.rich = base.hotel >= 3;
    for (let r = 0; r < 3; r++) {
      let best = null;
      const t = { ...base };
      for (let k = 0; k < 120; k++) {
        // 多次仍超预算时逐级下调档位
        if (k && k % 20 === 0 && best.bad.some(b => b.startsWith("超预算"))) {
          const order = ["food", "hotel", "spot"].filter(x => t[x] > 0).sort((a, b) => t[b] / { food: 6, hotel: 4, spot: 2 }[b] - t[a] / { food: 6, hotel: 4, spot: 2 }[a]);
          if (order[0]) t[order[0]]--;
        }
        const plan = build(p, t, avoid, k >= 6), bad = check(plan);
        if (!best || bad.length < best.bad.length) best = { plan, bad };
        if (!bad.length) break;
        if (k >= 40 && best.bad.every(b => b.includes("占比"))) break; // 该城此类景点不够, 再试也达不到
      }
      const plan = best.plan;
      stops(plan).forEach(x => { if (x.type === "景点") avoid.add(x.name); });
      plan.id = r; plan.name = "ABC"[r]; plan.bad = best.bad;
      plan.color = window.TB_CFG.styles.find(x => x.key === p.styles[0]).color;
      plan.title = `${p.peopleLabel}${p.days}天${p.days - 1}晚 · ${[...new Set(plan.seq)].join("+")} · ${p.styles.join("+")} 线路图`;
      out.push(plan);
    }
    return out;
  }

  window.TB_ENGINE = { generate, check, budgetRange, estimate, stops, fmtTime, cityOf };
})();
