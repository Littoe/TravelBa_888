# -*- coding: utf-8 -*-
"""
第 1 步: 抓取长三角 12 城高德 v5 POI 原始数据 -> data_raw/pois.json (可断点续抓)
用法: python scripts/fetch_data.py     之后运行 build_data.py 生成前端数据
"""
import json, os, time, urllib.parse, urllib.request

KEY = os.environ.get("AMAP_SRV_KEY")
if not KEY:
    raise SystemExit("请先设置环境变量 AMAP_SRV_KEY (高德「Web服务」Key)")
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # 仓库根目录
RAW = os.path.join(HERE, "data_raw")
OUT = os.path.join(RAW, "pois.json")
CITIES = ["上海", "杭州", "南京", "苏州", "无锡", "宁波", "合肥", "常州", "绍兴", "嘉兴", "南通", "温州"]
# (组, 关键词, 类型码, 页数)
QUERIES = [
    ("spot", "景点", "110000", 3), ("spot", "5A景区", "110000", 1), ("spot", "4A景区", "110000", 1),
    ("spot", "博物馆", "140100", 1), ("spot", "美术馆", "140400", 1), ("spot", "科技馆", "140600", 1),
    ("spot", "公园", "110100", 1), ("spot", "步行街", "", 1),
    ("hotel", "酒店", "100000", 4), ("hotel", "豪华酒店", "100100", 1), ("hotel", "民宿", "100000", 1),
    ("food", "美食", "050000", 6), ("food", "特色菜", "050100", 2),
]
STATIONS = {"上海": "上海虹桥站", "杭州": "杭州东站", "南京": "南京南站", "苏州": "苏州站", "无锡": "无锡站", "宁波": "宁波站",
            "合肥": "合肥南站", "常州": "常州站", "绍兴": "绍兴北站", "嘉兴": "嘉兴南站", "南通": "南通站", "温州": "温州南站"}
AIRPORTS = {"上海": "上海虹桥国际机场", "杭州": "杭州萧山国际机场", "南京": "南京禄口国际机场", "苏州": "苏南硕放国际机场",
            "无锡": "苏南硕放国际机场", "宁波": "宁波栎社国际机场", "合肥": "合肥新桥国际机场", "常州": "常州奔牛国际机场",
            "绍兴": "杭州萧山国际机场", "嘉兴": "嘉兴南湖机场", "南通": "南通兴东国际机场", "温州": "温州龙湾国际机场"}

def call(kw, types, region, page, limit=True):
    q = {"key": KEY, "keywords": kw, "region": region, "city_limit": "true" if limit else "false",
         "page_size": 25, "page_num": page, "show_fields": "business"}
    if types:
        q["types"] = types
    url = "https://restapi.amap.com/v5/place/text?" + urllib.parse.urlencode(q)
    err = ""
    for i in range(4):
        try:
            with urllib.request.urlopen(url, timeout=15) as r:
                d = json.loads(r.read().decode("utf-8"))
            if d.get("status") == "1":
                return d.get("pois", [])
            err = f"{d.get('infocode')} {d.get('info')}"
            if d.get("infocode") in ("10003", "10044", "10045"):  # 日配额用尽
                raise SystemExit("配额用尽: " + err)
        except OSError as e:
            err = str(e)
        time.sleep(1 + i)
    print("   !! 失败", region, kw, page, err, flush=True)
    return None

def main():
    os.makedirs(RAW, exist_ok=True)
    db = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {}
    for c in CITIES:
        rec = db.setdefault(c, {"done": {}, "station": {}})
        for grp, kw, types, pages in QUERIES:
            for p in range(1, pages + 1):
                k = f"{grp}|{kw}|{p}"
                if k in rec["done"]:
                    continue
                ps = call(kw, types, c, p)
                if ps is None:
                    continue
                rec["done"][k] = [{"id": x["id"], "n": x["name"], "loc": x["location"], "type": x.get("type", ""),
                                   "tc": x.get("typecode", ""), "ad": x.get("adname", ""), "b": x.get("business", {})} for x in ps]
                time.sleep(0.36)
                if len(ps) < 25:
                    break
        for kind, name in (("rail", STATIONS[c]), ("airport", AIRPORTS[c])):
            if kind not in rec["station"]:
                ps = call(name, "150100" if kind == "airport" else "150200", c, 1, limit=False)
                if ps:
                    rec["station"][kind] = {"name": name, "hit": ps[0]["name"], "loc": ps[0]["location"]}
                time.sleep(0.36)
        json.dump(db, open(OUT, "w", encoding="utf-8"), ensure_ascii=False)
        cnt = {g: len({x["id"] for k, v in rec["done"].items() if k.startswith(g) for x in v}) for g in ("spot", "hotel", "food")}
        print(c, cnt, {k: v["hit"] for k, v in rec["station"].items()}, flush=True)
    print("DONE", flush=True)

if __name__ == "__main__":
    main()
