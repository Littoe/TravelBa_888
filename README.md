# 旅游吧 TravelBa

> 选城市 · 定预算 · 出线路。基于高德开放平台的旅行行程规划 demo。

选好城市、人数、天数、风格和人均预算，一次生成 3 条可对比的旅行线路。每条线路精确到每个景点的停留时间、每段路的交通方式和人均花费，并能一键导出、在高德地图中打开。

![演示动图（3 倍速）](docs/images/demo.gif)

完整演示视频（1 分 56 秒，1080p）：[docs/demo.mp4](docs/demo.mp4)

## 功能

- **地球仪首页**：3D 地球标注各国边界，中国整体染红，点击后镜头推进到全国地图
- **城市热度图**：以城市边界划分，按热度着色，悬停凸显；目前开放长三角 12 城
- **单城地图**：视野锁定在所选城市，展示该城景点
- **自由定制**：人数、天数、风格（最多 2 种）、预算侧重（最多 2 项）、起终点、人均预算
- **三条线路对比**：每条都有线路图、人均价格和风格占比
- **行程与地图联动**：点某天标红当天线路，点景点或餐厅展开简介，点路段显示方式和时长
- **高铁跨城**：可自动串联周边城市，起终点仍在所选城市
- **一键导出**：复制单日或全程数据，含时间、坐标、费用和高德链接

开放城市：上海、杭州、南京、苏州、无锡、宁波、合肥、常州、绍兴、嘉兴、南通、温州。

## 截图

| 地球仪首页 | 选择目的地 | 单城地图 | 定制行程 |
|:---:|:---:|:---:|:---:|
| ![地球仪首页](docs/images/01_globe.png) | ![选择目的地](docs/images/02_china.png) | ![单城地图](docs/images/03_city.png) | ![定制行程](docs/images/04_params.png) |

| 三条线路 | 每日行程联动 | 高铁跨城 |
|:---:|:---:|:---:|
| ![三条线路](docs/images/05_routes.png) | ![每日行程联动](docs/images/06_day.png) | ![高铁跨城](docs/images/08_hsr.png) |

导出数据（右侧是实际复制到剪贴板的内容）：

![导出数据](docs/images/07_export.png)

## 运行方法

需要 Python 3 和 Chrome 或 Edge 浏览器，前端没有其他依赖，也不需要构建。

**1. 填写高德密钥**

出于安全考虑，仓库不包含密钥。在[高德开放平台](https://console.amap.com/dev/key/app)申请后，把 `demo/js/config.example.js` 复制为 `demo/js/config.local.js`，填入：

| 字段 | 高德 Key 类型 | 用途 |
|---|---|---|
| `amapKey` | Web端(JS API) | 可缩放、可拖动的地图 |
| `amapSec` | 与上面 Key 配套的安全密钥 | JS API 鉴权 |
| `srvKey` | Web服务 | 线路静态图的底图 |

不填也能运行：行程照常生成，线路图只画线路和标记，地图区域会提示未加载。

**2. 启动**

```bash
cd demo
python -m http.server 8000
```

**3. 打开** <http://localhost:8000>

> `config.local.js` 已加入 `.gitignore`。密钥在浏览器中可见，公开部署前请在高德控制台设置域名白名单。

## API 说明

### 高德开放平台接口

| 接口 | 用在哪里 | 说明 |
|---|---|---|
| JS API 2.0 | `demo/js/maps.js` | 单城地图、线路地图、折线与标记、视野锁定 |
| `GET /v3/staticmap` | `demo/js/maps.js` | 线路图底图，线路和标记用 SVG 叠加 |
| `GET /v5/place/text` | `scripts/fetch_data.py` | 预先抓取景点、酒店、美食的评分与餐饮人均 |
| `GET /v3/direction/driving` | `scripts/amap_api_test.py` | 仅用于接口联调，demo 运行时不调用 |
| `uri.amap.com/marker` | `demo/js/routes.js` | 导出内容里的高德链接 |

### 行程引擎 `window.TB_ENGINE`

纯前端 JavaScript，见 `demo/js/engine.js`。

| 方法 | 作用 |
|---|---|
| `generate(params)` | 生成 3 条线路 |
| `check(plan)` | 按行程规则自检，返回违反项列表 |
| `budgetRange(city, days, people)` | 返回人均预算的下限和上限 |
| `stops(plan)` | 按顺序取出全程所有地点 |

```js
const plans = TB_ENGINE.generate({
  city: "苏州", people: 2, peopleLabel: "2人", days: 3,
  styles: ["人文", "自然"],   // 休闲 / 科技 / 人文 / 自然 / 艺术 / 热门
  focus: ["美食"],            // 景点 / 美食 / 酒店，可为空
  cross: false,               // true = 允许高铁跨城
  start: "高铁站", end: "机场",
  budget: 1000                // 人均，元
});
```

### 行程规则

- 首日 10:00 开始，末日 16:00 前结束
- 午餐 11:00–12:00、晚餐 17:00–19:00 开始（末日不含晚餐）
- 景点停留 40–240 分钟，每个动作前后各留 15 分钟
- 每天交通不超过 4 小时，自然风格不超过 5 小时
- 19:00–22:00 回酒店，次日 8:00–10:00 出发
- 所选风格景点占比不低于 40%，选两种时各不低于 20%

抽样测试 690 条线路，639 条满足全部规则。其余主要是科技类景点较少的城市达不到风格占比，页面会标出“未完全满足”。运行测试：`node scripts/test_engine.js`。

## 目录结构

```
demo/       网页 demo（index.html、css、js、字体、图片）
scripts/    数据抓取与生成、规则测试、自动录屏脚本
docs/       截图、动图、演示视频
```

重新生成数据：设置环境变量 `AMAP_SRV_KEY` 后，依次运行 `scripts/fetch_data.py`、`scripts/build_data.py`、`scripts/build_geo.py`。

## 数据说明

- 酒店房价和大部分门票是**估算值**，页面标有“估”
- 交通时长按距离估算，**不是实时路况**；地图上的线路是站点间直线
- 全国城市热度是**示意值**
- 景点简介和参考门票未逐条核实，出行前请以官方信息为准

## 素材与数据来源

- 地图与地点数据：[高德开放平台](https://lbs.amap.com/)
- 行政区边界：[阿里云 DataV](https://datav.aliyun.com/portal/school/atlas/area_selector)；水系与国界线：[Natural Earth](https://www.naturalearthdata.com/)
- 地球纹理：NASA Blue Marble；3D 渲染：[three.js](https://threejs.org/)
- 字体：斗鱼追光体，来自[猫啃网](https://www.maoken.com)，随附说明标注可免费商用

## 署名

作者：**Hutongyi**（[@Littoe](https://github.com/Littoe)）

© 2026 Hutongyi。本作品的策划与创意版权归作者所有，未经许可请勿用于商业用途。第三方素材与数据的权利归各自权利人所有。
