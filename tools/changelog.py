#!/usr/bin/env python3
"""data/changelog.json 만들기 — git 커밋 메시지 중 '(v1.xx)'가 붙은 것을 버전별 업데이트 기록으로 모은다.
사용: python3 tools/changelog.py ["v1.85|이번 버전 내용"]   (아직 커밋 전인 이번 버전을 맨 위에 더할 때)
버전별 한 줄 요약은 tools/changelog-sum.json에 적는다. [대괄호] 안은 화면에서 강조색."""
import json, re, subprocess, sys
from datetime import datetime, timezone, timedelta
KST = timezone(timedelta(hours=9))
out = subprocess.run(["git", "log", "--format=%at%x1f%s"], capture_output=True, text=True, check=True).stdout
seen, items = set(), []
def add(v, ts, text):
    if v in seen: return
    seen.add(v)
    text = re.sub(r"\s*\((v\d+\.\d+)\)\s*$", "", text).strip()
    d = datetime.fromtimestamp(ts, KST)
    items.append({"v": v, "date": d.strftime("%Y-%m-%d"), "time": d.strftime("%H:%M"), "text": text})
if len(sys.argv) > 1:
    v, text = sys.argv[1].split("|", 1)
    add(v, datetime.now(KST).timestamp(), text)
for line in out.splitlines():
    ts, subj = line.split("\x1f", 1)
    m = re.search(r"\((v\d+\.\d+)\)\s*$", subj)
    if m: add(m.group(1), int(ts), subj)
SUM = json.load(open("tools/changelog-sum.json"))
for x in items: x["sum"] = SUM.get(x["v"], "")
items.sort(key=lambda x: [int(n) for n in x["v"][1:].split(".")], reverse=True)
json.dump({"updated": f'{items[0]["date"]} {items[0]["time"]}', "items": items}, open("data/changelog.json", "w"), ensure_ascii=False, indent=0)
print(len(items), "개 버전 ·", items[0]["v"], items[0]["date"], items[0]["time"])
