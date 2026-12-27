# -*- coding: utf-8 -*-
"""
高德地图 Web 服务 API 联调脚本
验证：POI 文本搜索 (place/text) 与 路径规划 (direction)
用法：python scripts/amap_api_test.py
说明：请在高德开放平台确认「Web 服务」类型 key 已创建并激活。
"""
import json
import os
import urllib.parse
import urllib.request

# —— 高德开放平台 key ——
KEY = os.environ.get("AMAP_SRV_KEY", "")  # 「Web服务」Key, 从环境变量读取

BASE = "https://restapi.amap.com/v3"


def call(path, params):
    params = dict(params)
    params["key"] = KEY
    params["output"] = "JSON"
    url = BASE + path + "?" + urllib.parse.urlencode(params)
    print("REQUEST:", url.replace(KEY, "***") if KEY else url)
    with urllib.request.urlopen(url, timeout=15) as r:
        return json.loads(r.read().decode("utf-8"))


def show_poi(data):
    print("status=%s infocode=%s info=%s" % (data.get("status"), data.get("infocode"), data.get("info")))
    pois = data.get("pois") or []
    print("count=%d" % int(data.get("count", 0)))
    for p in pois[:5]:
        print("  -", p.get("name"), "|", p.get("type"), "|", p.get("pname"), p.get("cityname"),
              "|", p.get("location"), "| 评分:", p.get("biz_ext", {}).get("rating", "-"),
              "| 人均:", p.get("biz_ext", {}).get("cost", "-"))


def show_direction(data):
    print("status=%s infocode=%s info=%s" % (data.get("status"), data.get("infocode"), data.get("info")))
    route = data.get("route") or {}
    paths = route.get("paths") or []
    if paths:
        print("distance(m)=%s duration(s)=%s steps=%d" % (
            paths[0].get("distance"), paths[0].get("duration"), len(paths[0].get("steps", []))))


def main():
    print("=" * 60)
    print("1) POI 文本搜索：上海「景点」")
    try:
        show_poi(call("/place/text", {"keywords": "景点", "city": "上海", "offset": 5, "page": 1}))
    except Exception as e:
        print("ERROR:", e)

    print("=" * 60)
    print("2) 驾车路径规划：北京天安门 -> 奥林匹克公园")
    try:
        show_direction(call("/direction/driving", {
            "origin": "116.397428,39.90923",
            "destination": "116.397451,39.998901",
        }))
    except Exception as e:
        print("ERROR:", e)

    print("=" * 60)


if __name__ == "__main__":
    main()
