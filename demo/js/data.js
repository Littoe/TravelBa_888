// ============ 旅游吧 · 静态配置 ============
window.TB_CFG = {
  styles: [
    { key: "休闲", color: "#ff8a3d" }, { key: "科技", color: "#2f6ff0" }, { key: "人文", color: "#e0a800" },
    { key: "自然", color: "#2f9e44" }, { key: "艺术", color: "#7b4fe0" }, { key: "热门", color: "#ff4f7e" }
  ],
  hotColors: ["#ffe9c7", "#ffc979", "#ff9a4d", "#f8602f", "#d3141a"], // 城市热度 1-5
  peopleOpts: [{ v: 1, label: "1人" }, { v: 2, label: "2人" }, { v: 4, label: "3-4人" }, { v: 8, label: "5-8人" }],
  dayOpts: [{ v: 3, label: "3天2晚" }, { v: 5, label: "5天4晚" }, { v: 7, label: "7天6晚" }],
  amapKey: "", amapSec: "", srvKey: ""   // 高德密钥: 在 config.local.js 中填写, 见 config.example.js
};
