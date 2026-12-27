// ============ 结果页: A/B/C 总览 + 每日行程 + 导出 ============
(function () {
  const $ = id => document.getElementById(id), M = window.TB_MAPS, E = window.TB_ENGINE, esc = M.esc;
  const yuan = n => "¥" + Math.round(n).toLocaleString("zh-CN");
  let plans = [], cur = null;

  function render(list) {
    plans = list; cur = null;
    const p = list[0];
    $("routes-title").textContent = `${p.city} · ${p.peopleLabel} · ${p.days}天`;
    $("export-all").disabled = true; $("export-all").textContent = "导出全程";
    $("plan-cards").className = "cards";
    $("plan-cards").innerHTML = list.map((x, i) => `
      <div class="card" data-p="${i}">
        ${M.picture(x, null)}
        <div class="card-b"><b>线路 ${x.name}</b><span class="card-price">人均 ${yuan(x.perCapita)}</span>
        <div class="card-m">${esc(x.title)}<br>${x.styleShare.map(s => `${s.st} ${Math.round(s.v * 100)}%`).join(" · ")} · ${[...new Set(x.seq)].join(" → ")}</div></div>
      </div>`).join("");
    $("plan-detail").innerHTML = `<div class="empty">点选一条线路，查看每日行程</div>`;
    $("routes-body").scrollTop = 0;
    M.loadPics($("plan-cards"));
  }

  function open(i) {
    if (cur === plans[i]) return M.liveReset();
    cur = plans[i];
    $("plan-cards").className = "cards mini";
    document.querySelectorAll(".card").forEach((c, k) => c.classList.toggle("on", k === i));
    $("export-all").disabled = false; $("export-all").textContent = `导出线路 ${cur.name}`;
    const c = cur.pc;
    $("plan-detail").innerHTML = `
      <div class="sum"><div class="sum-t">${esc(cur.title)}</div>
        <div class="sum-p">人均 <b>${yuan(cur.perCapita)}</b> <small>/ 预算 ${yuan(cur.budget)}</small></div>
        <div class="sum-m">门票 ${yuan(c.spot)} · 餐饮 ${yuan(c.food)} · 酒店 ${yuan(c.hotel)}<br>另计交通约 ${yuan(c.trans)}/人 · 标“估”为估算价</div>
        ${cur.bad.length ? `<div class="warn">未完全满足：${esc(cur.bad.join("；"))}</div>` : ""}</div>` +
      cur.dayList.map(dayHTML).join("");
    M.livePlan(cur);
    M.loadPics($("plan-detail"));
    $("routes-body").scrollTop = 0;
  }

  function dayHTML(d, i) {
    return `<div class="day" data-d="${i}">
      <div class="day-h" data-day="${i}"><img src="assets/theme/${d.theme}.webp" alt=""><div><b class="title-hollow">DAY ${i + 1}</b><span>${d.city} · ${d.theme} · 交通 ${d.transit}min</span></div></div>
      <div data-day="${i}" class="day-pic">${M.picture(cur, i)}</div>
      <div class="acts">${d.items.map(rowHTML).join("")}</div>
      <button class="day-export" data-x="${i}">导出 Day ${i + 1} 行程数据</button></div>`;
  }
  function rowHTML(x) {
    if (x.k === "leg") return `<div class="leg" data-leg="${x.id}"><i></i>${x.mode} ${x.min}min<small>${x.km}km${x.cost ? " · 约" + yuan(x.cost) : ""}</small></div>`;
    const t = E.fmtTime(x.start) + (x.stay ? "–" + E.fmtTime(x.start + x.stay) : "") + (x.leave ? " 出发" : "");
    const price = x.type === "景点" && !x.cost ? "免费" : x.cost ? `人均 ${yuan(x.cost)}${x.est ? '<em>估</em>' : ""}` : "";
    return `<div class="act" data-stop="${x.id}">${M.icon(x.type, M.colorOf(x, cur))}
      <div class="act-b"><div class="act-1"><span class="act-t">${t}</span>${x.stay ? `<span>停留 ${x.stay}min</span>` : ""}<span class="act-c">${price}</span></div>
      <div class="act-n">${esc(x.name)}${x.r ? `<small>${x.r.toFixed(1)}分</small>` : ""}</div>
      <div class="act-note">${esc(x.note)}</div></div></div>`;
  }

  // 事件统一委托, 避免重复绑定
  $("routes-body").addEventListener("click", e => {
    const q = s => e.target.closest(s);
    let el;
    if (el = q(".card")) return open(+el.dataset.p);
    if (el = q("[data-x]")) return window.TB_COPY(dayText(+el.dataset.x), `Day ${+el.dataset.x + 1} 数据已复制`);
    const mark = () => { document.querySelectorAll(".act.on,.leg.on,.day.on").forEach(x => x !== el && x.classList.remove("on")); };
    if (el = q("[data-stop]")) { mark(); const on = el.classList.toggle("on"); return on ? M.liveStop(el.dataset.stop) : M.liveDay(+el.closest(".day").dataset.d); }
    if (el = q("[data-leg]")) { mark(); el.classList.add("on"); return M.liveLeg(el.dataset.leg); }
    if (q("[data-day]")) { el = q(".day"); mark(); el.classList.add("on"); return M.liveDay(+el.dataset.d); }
  });
  $("export-all").addEventListener("click", () => cur && window.TB_COPY(planText(), `线路 ${cur.name} 全程数据已复制`));

  // ---- 导出文本: 含坐标与高德链接, 粘贴到手机点开即在高德显示当天全部地点 ----
  function dayBody(i) {
    const d = cur.dayList[i], L = [`【Day ${i + 1}】${d.city} · ${d.theme} · 交通共 ${d.transit}min`], seen = {}, pts = [];
    d.items.forEach(x => {
      if (x.k === "leg") return L.push(`   ↓ ${x.mode} ${x.min}min（约${x.km}km）`);
      L.push(`${E.fmtTime(x.start)} [${x.type}] ${x.name}${x.stay ? ` 停留${x.stay}min` : ""}${x.cost ? ` 人均¥${x.cost}${x.est ? "(估)" : ""}` : ""} (${x.loc.join(",")})`);
      if (!seen[x.loc]) { seen[x.loc] = 1; pts.push(`${x.loc.join(",")},${encodeURIComponent(x.name.replace(/[,|]/g, " "))}`); }
    });
    L.push("高德打开：https://uri.amap.com/marker?markers=" + pts.slice(0, 10).join("|"));
    return L.join("\n");
  }
  const dayText = i => `旅游吧 · ${cur.title}（线路 ${cur.name}）\n` + dayBody(i);
  const planText = () => `旅游吧 · ${cur.title}（线路 ${cur.name}）\n人均 ¥${cur.perCapita}（门票${cur.pc.spot}/餐饮${cur.pc.food}/酒店${cur.pc.hotel}），另计交通约¥${cur.pc.trans}\n\n` + cur.dayList.map((_, i) => dayBody(i)).join("\n\n");

  window.TB_ROUTES = { render, open, planText, dayText };
})();
