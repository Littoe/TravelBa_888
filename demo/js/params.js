// ============ 参数页: 自由度 + 人均预算滑块 ============
(function () {
  const CFG = window.TB_CFG, E = window.TB_ENGINE, $ = id => document.getElementById(id);
  const S = { people: 2, days: 3, styles: ["人文"], focus: [], cross: 0, pos: null, min: 0, max: 0, budget: 0 };
  const yuan = n => "¥" + Math.round(n).toLocaleString("zh-CN");
  // 高价餐厅/酒店会把上限拉得很高, 滑块用平方刻度让常用区间更好拖
  const toBudget = p => Math.round((S.min + (S.max - S.min) * p * p) / 10) * 10;
  const toPos = b => Math.sqrt(Math.max(0, Math.min(1, (b - S.min) / (S.max - S.min))));
  const PRESET = [["经济", { hotel: 0, food: 1, spot: 1 }], ["舒适", { hotel: 2, food: 3, spot: 2 }], ["品质", { hotel: 4, food: 5, spot: 2 }]];

  const GROUPS = {
    "chips-people": ["people", CFG.peopleOpts.map(o => [o.v, o.label])],
    "chips-days": ["days", CFG.dayOpts.map(o => [o.v, o.label])],
    "chips-style": ["styles", CFG.styles.map(o => [o.key, o.key, o.color]), 2],
    "chips-focus": ["focus", ["景点", "美食", "酒店"].map(x => [x, x]), 2],
    "chips-scope": ["cross", [[0, "只玩本城"], [1, "高铁跨城"]]]
  };
  function chips() {
    for (const id in GROUPS) {
      const [k, opts] = GROUPS[id];
      $(id).innerHTML = opts.map(([v, l, c]) => { const on = Array.isArray(S[k]) ? S[k].includes(v) : S[k] === v; return `<button class="chip${on ? " active" : ""}" data-v="${v}"${on && c ? ` style="background:${c};border-color:${c}"` : ""}>${l}</button>`; }).join("");
    }
  }
  for (const id in GROUPS) $(id).addEventListener("click", e => {
    const b = e.target.closest(".chip"); if (!b) return;
    const [k, opts, max] = GROUPS[id], v = opts.find(o => String(o[0]) === b.dataset.v)[0];
    if (max) {
      const a = S[k];
      if (a.includes(v)) { if (k === "styles" && a.length === 1) return window.TB_UI.toast("至少选择一种风格"); S[k] = a.filter(x => x !== v); }
      else if (a.length >= max) return window.TB_UI.toast(`最多选 ${max} 项，请先取消一项`);
      else S[k] = [...a, v];
    } else S[k] = v;
    chips(); if (k === "people" || k === "days") budget();
  });

  function budget() {
    const c = window.TB_STATE.city, r = E.budgetRange(c.name, S.days, S.people);
    S.min = r.min; S.max = r.max;
    if (S.pos == null) S.pos = toPos(E.estimate(c.name, S.days, S.people, PRESET[1][1]));
    $("budget-min").textContent = yuan(S.min); $("budget-max").textContent = yuan(S.max);
    $("budget-presets").innerHTML = PRESET.map(([n, t]) => { const v = Math.max(S.min, E.estimate(c.name, S.days, S.people, t)); return `<button data-b="${v}">${n}<small>${yuan(Math.round(v / 10) * 10)}</small></button>`; }).join("");
    paint();
  }
  function paint() {
    S.budget = Math.max(S.min, toBudget(S.pos));
    $("budget-slider").value = S.pos * 1000; $("budget-slider").style.setProperty("--p", S.pos * 100 + "%");
    $("budget-cur").textContent = yuan(S.budget); $("budget-day").textContent = `约 ${yuan(S.budget / S.days)} / 人 / 天`;
  }
  $("budget-slider").addEventListener("input", e => { S.pos = e.target.value / 1000; paint(); });
  $("budget-presets").addEventListener("click", e => { const b = e.target.closest("[data-b]"); if (b) { S.pos = toPos(+b.dataset.b); paint(); } });

  $("btn-gen").addEventListener("click", () => {
    const btn = $("btn-gen"); btn.disabled = true; btn.textContent = "正在规划…";
    setTimeout(() => {
      try {
        const p = { city: window.TB_STATE.city.name, people: S.people, peopleLabel: CFG.peopleOpts.find(o => o.v === S.people).label, days: S.days, styles: S.styles, focus: S.focus, cross: !!S.cross, start: $("sel-start").value, end: $("sel-end").value, budget: S.budget };
        window.TB_ROUTES.render(E.generate(p));
        window.TB_UI.show("screen-routes"); $("routes-body").scrollTop = 0; /* 隐藏时设置滚动无效, 须在显示后归零 */ window.TB_MAPS.liveInit(window.TB_STATE.city);
      } catch (err) { console.error(err); window.TB_UI.toast("生成失败：" + err.message); }
      btn.disabled = false; btn.textContent = "生成 3 份旅行线路";
    }, 30);
  });

  // 标题逐字浮现
  document.querySelectorAll("#params-body .field").forEach((f, i) => {
    const l = f.querySelector(".field-label b");
    l.innerHTML = [...l.textContent].map((c, j) => `<i style="animation-delay:${(i * .16 + j * .05).toFixed(2)}s">${c}</i>`).join("");
    f.style.animationDelay = (i * .16 + .12).toFixed(2) + "s";
  });
  window.TB_PARAMS = { initParams(city) { $("params-title").textContent = city.name + " · 定制行程"; S.pos = null; chips(); budget(); $("params-body").scrollTop = 0; } };
})();
