// 复制本文件为 config.local.js 并填入自己的高德密钥 (config.local.js 已被 .gitignore 忽略, 不会提交)
// 申请地址: https://console.amap.com/dev/key/app
Object.assign(window.TB_CFG, {
  amapKey: "", // 「Web端(JS API)」类型的 Key
  amapSec: "", // 与上面 Key 配套的安全密钥
  srvKey: ""   // 「Web服务」类型的 Key, 用于线路静态图
});
