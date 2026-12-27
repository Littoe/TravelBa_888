// ============ 主流程: 状态 / 屏幕切换 / 复制 / 高德加载 ============
(function () {
  const CFG = window.TB_CFG, $ = id => document.getElementById(id);
  window.TB_STATE = { city: null };
  window.TB_UI = {
    show(id) {
      document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === id));
      if (id === "screen-china") window.TB_MAPS.initChina();
      if (id === "screen-globe") window.TB_GLOBE.resume();
    },
    toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2200); }
  };
  window.TB_COPY = async function (text, msg) {
    let ok = false;
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand("copy"); } catch (e) { /* 走下方兜底 */ }
    ta.remove();
    if (!ok && navigator.clipboard) ok = await navigator.clipboard.writeText(text).then(() => true, () => false);
    window.TB_UI.toast(ok ? msg : "复制失败，请检查浏览器剪贴板权限");
  };
  window.TB_AMAP = {
    p: null,
    load(cb) {
      this.p = this.p || new Promise(r => {
        if (!CFG.amapKey) return r(null); // 未填密钥
        window._AMapSecurityConfig = { securityJsCode: CFG.amapSec };
        const s = document.createElement("script");
        s.src = "https://webapi.amap.com/maps?v=2.0&key=" + CFG.amapKey;
        s.onload = () => r(window.AMap); s.onerror = () => { this.p = null; r(null); };
        document.head.appendChild(s);
      });
      this.p.then(cb);
    }
  };
  document.addEventListener("DOMContentLoaded", () => {
    const go = (b, s, f) => $(b).addEventListener("click", () => { window.TB_UI.show(s); if (f) f(); });
    go("china-back", "screen-globe");
    go("btn-start", "screen-city", () => window.TB_MAPS.initCity(window.TB_STATE.city));
    go("city-back", "screen-china");
    go("city-enter", "screen-params", () => window.TB_PARAMS.initParams(window.TB_STATE.city));
    go("params-back", "screen-city");
    go("routes-back", "screen-params");
    window.TB_GLOBE.init();
  });
})();
