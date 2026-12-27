# -*- coding: utf-8 -*-
"""
全国市级边界 + 水系 -> demo/js/geo_data.js (固定比例 SVG 地图 + 地球仪染红轮廓)
         12 城精确边界 -> demo/js/boundary.js
边界来源: 阿里 DataV (含南海诸岛及断续线); 水系/国界线: Natural Earth
坐标统一吸附到网格, 相邻城市共用边界不会裂缝。
"""
import json, math, os, urllib.request

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # 仓库根目录
RAW = os.path.join(HERE, "data_raw"); os.makedirs(RAW, exist_ok=True)
JS = os.path.join(HERE, "demo", "js")
NE = "https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@master/geojson/"
SRC = {
    "city.json": "https://geo.datav.aliyun.com/areas_v3/bound/100000_full_city.json",
    "prov.json": "https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json",
    "rivers.json": NE + "ne_50m_rivers_lake_centerlines.geojson",
    "lakes.json": NE + "ne_50m_lakes.geojson",
    "borders.json": NE + "ne_110m_admin_0_boundary_lines_land.geojson",
}
def load(n):
    p = os.path.join(RAW, n)
    if not os.path.exists(p):
        req = urllib.request.Request(SRC[n], headers={"User-Agent": "Mozilla/5.0"})
        open(p, "wb").write(urllib.request.urlopen(req, timeout=60).read())
    return json.load(open(p, encoding="utf-8"))["features"]

YRD = ["上海", "杭州", "南京", "苏州", "无锡", "宁波", "合肥", "常州", "绍兴", "嘉兴", "南通", "温州"]
# 旅游热度 5 档 (demo 人工示意值, 未列出的城市为 1)
HOT = {
 5: "北京 上海 杭州 南京 成都 重庆 西安 广州 深圳 三亚",
 4: "苏州 武汉 长沙 天津 青岛 厦门 昆明 大理 丽江 桂林 拉萨 香港 澳门 哈尔滨 洛阳 黄山 张家界 台湾 无锡 宁波 珠海 大连",
 3: "合肥 常州 绍兴 嘉兴 南通 温州 沈阳 福州 济南 郑州 南昌 南宁 海口 贵阳 兰州 太原 长春 泉州 开封 大同 敦煌 酒泉 秦皇岛 烟台 威海 扬州 镇江 湖州 金华 台州 舟山 西双版纳 迪庆 阿坝 乐山 甘孜 九江 上饶 景德镇 泰安 承德 延边 呼伦贝尔 乌鲁木齐 伊犁 喀什 西宁 银川 呼和浩特 北海 佛山 汕头 潮州 遵义 黔东南 安顺 恩施 宜昌 湘西 岳阳 衡阳 淄博 延安 咸阳 宝鸡 阿勒泰 吐鲁番 林芝 日喀则",
 2: "石家庄 保定 唐山 张家口 邯郸 运城 晋中 忻州 临汾 丹东 本溪 吉林 齐齐哈尔 牡丹江 大兴安岭 徐州 连云港 淮安 盐城 泰州 宿迁 衢州 丽水 芜湖 安庆 池州 宣城 六安 马鞍山 滁州 漳州 龙岩 南平 莆田 宁德 赣州 吉安 宜春 萍乡 潍坊 日照 临沂 济宁 安阳 南阳 焦作 信阳 平顶山 三门峡 十堰 襄阳 荆州 黄冈 神农架 常德 郴州 株洲 湘潭 永州 惠州 东莞 中山 江门 清远 韶关 湛江 肇庆 阳江 柳州 河池 百色 崇左 贺州 绵阳 宜宾 自贡 泸州 都江堰 雅安 广元 南充 凉山 六盘水 毕节 铜仁 黔南 黔西南 保山 红河 普洱 德宏 怒江 楚雄 汉中 榆林 渭南 天水 张掖 嘉峪关 武威 甘南 海北 海西 海南藏族 固原 中卫 赤峰 鄂尔多斯 锡林郭勒 阿拉善 兴安 巴音郭楞 克拉玛依 哈密 昌吉 博尔塔拉 那曲 山南 阿里",
}
def hot_of(name):
    for lv in (5, 4, 3, 2):
        for k in HOT[lv].split():
            if name.startswith(k):
                return lv
    return 1
def short(n):
    for s in ("特别行政区", "市", "省"):
        if n.endswith(s) and len(n) > len(s) + 1:
            return n[:-len(s)]
    return n

def rings_of(g):
    if g["type"] == "Polygon": return [g["coordinates"][0]]
    if g["type"] == "MultiPolygon": return [p[0] for p in g["coordinates"]]
    return []
def lines_of(g):
    return [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"] if g["type"] == "MultiLineString" else []
def area(r):
    return abs(sum(r[i][0]*r[i-1][1]-r[i-1][0]*r[i][1] for i in range(len(r)))) / 2

# ---- Albers 等积圆锥 (中国常用参数) ----
R = math.radians
F1, F2, F0, L0 = R(25), R(47), R(35), R(105)
N = (math.sin(F1)+math.sin(F2))/2
C = math.cos(F1)**2 + 2*N*math.sin(F1)
RH0 = math.sqrt(C-2*N*math.sin(F0))/N
def albers(p):
    rho = math.sqrt(C-2*N*math.sin(R(p[1])))/N
    th = N*(R(p[0])-L0)
    return rho*math.sin(th), -(RH0-rho*math.cos(th))
def merc(p):
    return R(p[0]), -math.log(math.tan(math.pi/4+R(p[1])/2))

class View:
    def __init__(s, proj, pts, w, pad, grid):
        q = [proj(p) for p in pts]
        x0, x1 = min(a for a, _ in q), max(a for a, _ in q)
        y0, y1 = min(b for _, b in q), max(b for _, b in q)
        s.k = (w-2*pad)/(x1-x0); s.x0, s.y0, s.pad, s.proj, s.grid = x0, y0, pad, proj, grid
        s.w, s.h = w, round((y1-y0)*s.k+2*pad)
    def pt(s, p):
        x, y = s.proj(p)
        f = lambda v: round(round(v/s.grid)*s.grid, 1)
        return f((x-s.x0)*s.k+s.pad), f((y-s.y0)*s.k+s.pad)
    def path(s, parts, close, keep=1):
        out = []
        for r in parts:
            pts = []
            for p in r:
                q = s.pt(p)
                if not pts or q != pts[-1]: pts.append(q)
            if len(pts) < (3 if close else 2):
                if close and keep and pts:   # 极小岛礁保留为一个点
                    x, y = pts[0]; out.append(f"M{x:g} {y:g}h1v1h-1z")
                continue
            out.append("M"+"L".join(f"{x:g} {y:g}" for x, y in pts)+("z" if close else ""))
        return "".join(out)

city_f, prov_f = load("city.json"), load("prov.json")
provs = [f for f in prov_f if f["properties"].get("name")]
dash = [f for f in prov_f if not f["properties"].get("name")]
SINGLE = {"110000", "120000", "310000", "500000", "810000", "820000", "710000"}  # 直辖市/港澳台按整体
cities = []
for f in city_f:
    pr = f["properties"]
    if not pr.get("name") or str(pr["adcode"])[:2]+"0000" in SINGLE: continue
    cities.append((short(pr["name"]), f["geometry"]))
for f in provs:
    if str(f["properties"]["adcode"]) in SINGLE:
        cities.append((short(f["properties"]["name"]), f["geometry"]))
by = {}
for n, g in cities: by.setdefault(n, g)
missing = [c for c in YRD if c not in by]
assert not missing, missing

def bbox(rs):
    xs = [p[0] for r in rs for p in r]; ys = [p[1] for r in rs for p in r]
    return min(xs), min(ys), max(xs), max(ys)
def hit(rs, b):
    x0, y0, x1, y1 = bbox(rs); return x0 < b[2] and x1 > b[0] and y0 < b[3] and y1 > b[1]

# 全国图
allpts = [p for f in provs for r in rings_of(f["geometry"]) for p in r] + [p for f in dash for r in rings_of(f["geometry"]) for p in r]
V = View(albers, allpts, 1000, 8, 0.5)
# 长三角放大插图
yb = bbox([r for c in YRD for r in rings_of(by[c]) if area(r) > .01])
W = View(merc, [(yb[0], yb[1]), (yb[2], yb[3])], 1000, 14, 0.5)

rivers = [f for f in load("rivers.json")]
lakes = [f for f in load("lakes.json")]
cn = (73, 17, 136, 54)
def clean(ls, b): return [l for l in ls if len(l) > 1 and hit([l], b)]
def layer(view, b, big):
    cs = []
    for n, g in cities:
        rs = rings_of(g)
        if big and not hit(rs, b): continue
        lab = max(rs, key=area); bx = bbox([lab])
        c = view.pt(((bx[0]+bx[2])/2, (bx[1]+bx[3])/2))
        cs.append({"n": n, "h": hot_of(n), "o": 1 if n in YRD else 0, "d": view.path(rs, True), "c": c})
    return {
        "w": view.w, "h": view.h, "cities": cs,
        "prov": view.path([r for f in provs for r in rings_of(f["geometry"]) if not big or hit([r], b)], True),
        "river": view.path([l for f in rivers for l in clean(lines_of(f["geometry"]), b)], False),
        "lake": view.path([r for f in lakes for r in rings_of(f["geometry"]) if hit([r], b)], True, 0),
        "dash": "" if big else view.path([r for f in dash for r in rings_of(f["geometry"])], True),
    }

def snap(r, g, nd):
    o = []
    for p in r:
        q = [round(round(p[0]/g)*g, nd), round(round(p[1]/g)*g, nd)]
        if not o or o[-1] != q: o.append(q)
    return o
globe = {
    "china": [s for f in provs for r in rings_of(f["geometry"]) if area(r) > .002 for s in [snap(r, .1, 1)] if len(s) > 3],
    "borders": [snap(l, .1, 1) for f in load("borders.json") for l in lines_of(f["geometry"])],
}
geo = {"nation": layer(V, cn, False), "yrd": layer(W, yb, True), "globe": globe}
open(os.path.join(JS, "geo_data.js"), "w", encoding="utf-8").write("window.TB_GEO = "+json.dumps(geo, ensure_ascii=False, separators=(",", ":"))+";\n")

b12 = {}
for c in YRD:
    rs = rings_of(by[c]); mx = max(area(r) for r in rs)
    b12[c] = [snap(r, .003, 3) for r in rs if area(r) > mx*.004]
open(os.path.join(JS, "boundary.js"), "w", encoding="utf-8").write("window.TB_BOUNDARY = "+json.dumps(b12, ensure_ascii=False, separators=(",", ":"))+";\n")
for k in ("nation", "yrd"):
    g = geo[k]; print(k, g["w"], g["h"], "城市", len(g["cities"]), "水系", len(g["river"])//1024, "KB")
print("globe rings", len(globe["china"]), "| geo KB", os.path.getsize(os.path.join(JS, "geo_data.js"))//1024,
      "| boundary KB", os.path.getsize(os.path.join(JS, "boundary.js"))//1024, {c: len(r) for c, r in b12.items()})
