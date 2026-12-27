# -*- coding: utf-8 -*-
"""
第 2 步: data_raw/pois.json -> demo/js/poi_data.js (筛选 + 分档)
真实字段: 名称/坐标/评分/餐饮人均/菜系/招牌菜 (高德 v5)
估算字段 (est=1): 酒店房价、景点门票。高德接口不返回这两项。
"""
import json, os, re, sys
from statistics import mean
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # 仓库根目录
db = json.load(open(os.path.join(HERE, "data_raw", "pois.json"), encoding="utf-8"))
NP = os.path.join(HERE, "scripts", "spot_notes.json")
NOTES = json.load(open(NP, encoding="utf-8")) if os.path.exists(NP) else {}
HOT = {"上海": 5, "杭州": 5, "南京": 5, "苏州": 4, "无锡": 4, "宁波": 4}
ADC = {"上海": "310000", "杭州": "330100", "南京": "320100", "苏州": "320500", "无锡": "320200", "宁波": "330200", "合肥": "340100", "常州": "320400", "绍兴": "330600", "嘉兴": "330400", "南通": "320600", "温州": "330300"}
CORE = {"上海": [121.4757, 31.2304], "杭州": [120.1636, 30.2540], "南京": [118.7880, 32.0400], "苏州": [120.6240, 31.3130], "无锡": [120.3010, 31.5740], "宁波": [121.5540, 29.8720],
        "合肥": [117.2920, 31.8650], "常州": [119.9570, 31.7790], "绍兴": [120.5830, 29.9960], "嘉兴": [120.7550, 30.7560], "南通": [120.8620, 32.0100], "温州": [120.6560, 28.0170]}
LV = {"上海": 1.35, "杭州": 1.2, "南京": 1.1, "苏州": 1.1}   # 城市房价系数 (估算)
N_SPOT, N_HOTEL, N_FOOD = 50, 100, 150

def f(x):
    try: return float(x)
    except (TypeError, ValueError): return None
def uniq(c, g):
    seen, out = set(), []
    for k, v in db[c]["done"].items():
        if not k.startswith(g + "|"): continue
        for i, p in enumerate(v):
            if p["id"] in seen: continue
            seen.add(p["id"])
            r = f(p["b"].get("rating"))
            if not r: continue
            p = dict(p, r=r, pos=i + 25 * (int(k.split("|")[2]) - 1), kw=k.split("|")[1], xy=[float(z) for z in p["loc"].split(",")])
            out.append(p)
    return out
def base(n): return re.split(r"[(（\-·]", n)[0]
def near(a, b, d): return abs(a[0]-b[0]) < d and abs(a[1]-b[1]) < d

BAD = re.compile(r"售票|停车|入口|出口|游客中心|服务中心|管理|培训|幼儿|公司|画室|工作室|写真|摄影|东门|西门|南门$|北门|检票|码头$|卫生间|委员会|办公|观景台|观景平台|观景点|打卡|广场店|体育公园|口袋公园|健身|旅行社|租赁|营地|暂停|装修|闭馆|社区|村委")
def style(p):
    n, t = p["n"], p["type"]; s = n + t
    if re.search(r"科技|科学|天文|航天|航空|气象|汽车博|机器人|数字|地质|科普", n) or p["tc"].startswith("1406"): return "科技"
    if re.search(r"美术|艺术|画院|书画|创意|文创|雕塑|剧院|音乐", s): return "艺术"
    if re.search(r"博物|纪念|故居|寺|庙|古镇|古城|遗址|陵|祠|书院|塔|城墙|藏书|故里|旧址|教堂|城隍|道观|古街|老街|名人|大屠杀|府|宅", s): return "人文"
    if re.search(r"乐园|欢乐|步行街|商业街|天地|外滩|广场|度假|街区|动漫|影视|世界$|夜市|坊", s): return "休闲"
    if re.search(r"山|湖|湿地|公园|植物园|动物园|海|岛|森林|瀑|峡|溪|洞|江|河|滩|谷|园", n): return "自然"
    return "休闲"
def stay(p, s):
    n = p["n"] + p["type"]
    if re.search(r"迪士尼|欢乐谷|恐龙园|影视|野生动物|方特|乐园|海昌", n): return 240
    if re.search(r"博物|科技|科学|天文|古镇|山|湿地|植物园|动物园|森林|海洋", n): return 150
    if re.search(r"湖|公园|园林|美术|古城|遗址|陵|园", n): return 110
    if re.search(r"街|坊|天地|寺|故居|旧址|纪念", n): return 80
    return 90

def spots(c):
    L = [p for p in uniq(c, "spot") if p["n"] not in NOTES.get("_drop", []) and not BAD.search(p["n"]) and re.match(r"11|140[1-6]|0610|0805|0801", p["tc"]) and p["r"] >= 4.0]
    for p in L:
        kt = str(p["b"].get("keytag", "")) + str(p["b"].get("rectag", ""))
        p["a"] = 5 if "5A" in kt else 4 if "4A" in kt else 0
        p["sc"] = p["r"] + (0.9 if p["a"] == 5 else 0.45 if p["a"] == 4 else 0) + (max(0, 75 - p["pos"]) / 150 if p["kw"] == "景点" else max(0, 25 - p["pos"]) / 80)
        if p["n"] in NOTES.get(c, {}): p["sc"] += .3
        p["s"] = (NOTES.get(c, {}).get(p["n"]) or [0, 0, None])[2] or style(p)
    L.sort(key=lambda p: -p["sc"])
    out = []
    def ok(p):
        return not any(base(q["n"]) == base(p["n"]) or (near(q["xy"], p["xy"], .008) and (base(q["n"])[:3] in p["n"] or base(p["n"])[:3] in q["n"])) or near(q["xy"], p["xy"], .0006) for q in out)
    for s, k in (("科技", 5), ("艺术", 6), ("自然", 10), ("人文", 10), ("休闲", 8)):
        for p in [x for x in L if x["s"] == s]:
            if sum(q["s"] == s for q in out) >= k: break
            if ok(p): out.append(p)
    for p in L:
        if len(out) >= N_SPOT: break
        if p not in out and ok(p): out.append(p)
    out.sort(key=lambda p: -p["sc"])
    return out

FREE = re.compile(r"博物|纪念|故居|公园|广场|街|外滩|天地|湿地|美术馆|图书|创意|文创|旧址|绿地|湖$|坊|古城|步道")
def ticket(c, p):
    v = NOTES.get(c, {}).get(p["n"])
    if v and v[1] is not None: return v[1]
    if FREE.search(p["n"] + p["type"].split(";")[-1]) and p["a"] < 4: return 0
    return 80 if p["a"] == 5 else 40 if p["a"] == 4 else 0 if FREE.search(p["n"]) else 20
def snote(c, p):
    v = NOTES.get(c, {}).get(p["n"])
    if v: return v[0]
    rt = str(p["b"].get("rectag") or ""); ot = p["b"].get("opentime_today")
    kind = rt if rt and rt != "景区" else (p["type"].split("|")[0].split(";")[-1])
    return f"{p['ad']} · {kind}" + (f" · 今日开放 {ot}" if ot else "")

HB = [("豪华", r"丽思|四季|柏悦|半岛|华尔道夫|文华东方|宝格丽|安缦|瑞吉|悦榕|璞丽|香格里拉|洲际|万豪|希尔顿(?!欢朋|花园|惠庭)|凯悦|威斯汀|君悦|JW|康莱德|费尔蒙|索菲特|喜来登", 1100),
      ("高档", r"皇冠|铂尔曼|万丽|诺富特|温德姆|开元名都|开元名庭|金陵|君澜|豪生|万怡|雅高|国宾|凯宾|英迪格|花园酒店|希尔顿花园|维景|饭店", 620),
      ("舒适", r"亚朵|全季|桔子|智选|欢朋|惠庭|美居|维也纳|丽枫|麗枫|喆啡|秋果|和颐|开元曼居|漫心|美仑|宜必思尚品|水晶", 380),
      ("经济", r"汉庭|如家|7天|七天|锦江之星|格林|莫泰|速8|城市便捷|布丁|尚客优|海友|宜必思|怡莱|轻住|快捷|宾馆|旅馆|旅社|招待所", 210),
      ("青旅", r"青年旅|青旅|太空舱|胶囊|床位|求职|旅舍", 90)]
KT = {"豪华": 900, "五星": 900, "高档": 560, "四星": 520, "舒适": 340, "三星": 300, "经济": 210, "民宿": 320, "客栈": 260, "公寓": 260, "旅馆": 180, "青年": 90}
def hprice(c, p):
    k = LV.get(c, 1.0); s = p["n"]
    if re.search(HB[4][1], s): return round(90 * k / 10) * 10
    for _, rg, v in HB[:4]:
        if re.search(rg, s): return round(v * k / 10) * 10
    t = str(p["b"].get("keytag", "")) + p["type"]
    for w, v in KT.items():
        if w in t: return round(v * k / 10) * 10
    return round(300 * k / 10) * 10

def tiers(items, n, key="price", zero=False):
    """按城市分 n 档: 价格排序等频切分, 相同价格必在同一档"""
    vals = sorted(p[key] for p in items if not (zero and p[key] == 0))
    m = n - 1 if zero else n
    if len(set(vals)) <= m: cuts = sorted(set(vals))[:-1]
    else:
        cuts, u = [], sorted(set(vals))
        for i in range(1, m):
            q = vals[len(vals) * i // m - 1]
            while cuts and q <= cuts[-1]:
                nx = [x for x in u if x > cuts[-1]]
                if len(nx) < 2: break
                q = nx[0]
            if not cuts or q > cuts[-1]: cuts.append(q)
    out = []
    for p in items:
        lv = 1 if zero and p[key] == 0 else (2 if zero else 1) + sum(p[key] > x for x in cuts)
        out.append(min(lv, n))
    q = []
    for i in range(1, n + 1):
        v = [p[key] for p, l in zip(items, out) if l == i]
        q.append({"min": min(v), "max": max(v), "avg": round(mean(v), 1), "n": len(v)} if v else {"min": 0, "max": 0, "avg": 0, "n": 0})
    for i in range(n):   # 空档沿用相邻档, 保证预算计算连续
        if not q[i]["n"]:
            s = q[i-1] if i else next(x for x in q if x["n"]); q[i] = dict(s, n=0)
    return out, q

def main():
    cities, pois = [], {}
    for c in db:
        S = spots(c)
        n = len(S)
        sp = [{"n": p["n"], "t": "景点", "s": p["s"], "r": p["r"], "rl": 3 if p["r"] >= 4.7 else 2 if p["r"] >= 4.4 else 1,
               "hot": 3 if i < n * .34 else 2 if i < n * .67 else 1, "price": ticket(c, p), "est": 1, "d": stay(p, p["s"]),
               "loc": p["xy"], "note": snote(c, p)} for i, p in enumerate(S)]
        l, qs = tiers(sp, 3, zero=True)
        for p, x in zip(sp, l): p["tl"] = x
        H = sorted([p for p in uniq(c, "hotel") if p["tc"].startswith("10") and p["r"] >= 4.0 and not re.search(r"钟点|电竞|求职|培训|停车|公司", p["n"])], key=lambda p: -p["r"])[:N_HOTEL]
        ho = [{"n": p["n"], "t": "酒店", "r": p["r"], "price": hprice(c, p), "est": 1, "loc": p["xy"], "note": f"{p['ad']} · {p['b'].get('keytag') or '酒店'}"} for p in H]
        l, qh = tiers(ho, 5)
        for p, x in zip(ho, l): p["pl"] = x
        F = [p for p in uniq(c, "food") if re.match(r"050[1-3]", p["tc"]) and f(p["b"].get("cost")) and p["r"] >= 4.0 and 12 <= f(p["b"]["cost"]) <= 1500 and not re.search(r"咖啡|奶茶|茶饮|蛋糕|甜品|酒吧|小吃街|美食街|美食城|美食广场", p["n"])]
        seen, G = {}, []
        for p in sorted(F, key=lambda p: (-p["r"], p["pos"])):   # 同一连锁最多 2 家
            b = base(p["n"]); seen[b] = seen.get(b, 0) + 1
            if seen[b] <= 2: G.append(p)
        G = G[:N_FOOD]
        fo = []
        for p in G:
            k = str(p["b"].get("keytag") or p["type"].split(";")[-1]).split(",")[0]; dish = "、".join(str(p["b"].get("tag") or "").split(",")[:3])
            fo.append({"n": p["n"], "t": "美食", "r": p["r"], "price": round(f(p["b"]["cost"])), "loc": p["xy"], "note": k + (f" · 招牌：{dish}" if dish else "")})
        l, qf = tiers(fo, 7)
        for p, x in zip(fo, l): p["pl"] = x
        st = db[c]["station"]; g = lambda k: {"name": st[k]["name"], "loc": [float(z) for z in st[k]["loc"].split(",")]}
        cities.append({"name": c, "adcode": ADC[c], "hot": HOT.get(c, 3), "center": CORE[c], "core": CORE[c], "airport": g("airport"), "rail": g("rail"), "q": {"spot": qs, "hotel": qh, "food": qf}})
        pois[c] = sp + ho + fo
        cnt = {}
        for p in sp: cnt[p["s"]] = cnt.get(p["s"], 0) + 1
        print(c, "景点", len(sp), cnt, "酒店", len(ho), [x["n"] for x in qh], "美食", len(fo), [x["n"] for x in qf], "美食价", qf[0]["min"], qf[-1]["max"])
        if "-l" in sys.argv: print("  ", " | ".join(f"{p['n']}[{p['s'][0]}{p['price']}{'' if p['n'] in NOTES.get(c, {}) else '*'}]" for p in sp))
    open(os.path.join(HERE, "demo", "js", "poi_data.js"), "w", encoding="utf-8").write("window.TB_POI = " + json.dumps({"cities": cities, "pois": pois}, ensure_ascii=False, separators=(",", ":")) + ";\n")
main()
