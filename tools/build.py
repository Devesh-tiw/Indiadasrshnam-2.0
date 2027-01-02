"""python tools/build.py path/to/extracts"""

from pathlib import Path
from collections import defaultdict, Counter
import json, math, zipfile, sys, unicodedata

src = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1] / "atlas"


def norm(s):
    return "".join(
        c
        for c in unicodedata.normalize("NFD", s.lower())
        if c.isalnum()
        or (unicodedata.category(c).startswith("M") and not 768 <= ord(c) <= 879)
    )


def write(name, data):
    (out / (str(name) + ".json")).write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf8"
    )


def grid(y, x):
    return int(y * 2), int(x * 2)


def near(y, x, index):
    a, b = grid(y, x)
    for r in [1, 3, 8]:
        candidates = [
            i
            for m in range(a - r, a + r + 1)
            for n in range(b - r, b + r + 1)
            for i in index.get((m, n), ())
        ]
        if candidates:
            return min(
                candidates,
                key=lambda v: (v[1] - y) ** 2
                + ((v[2] - x) * math.cos(math.radians(y))) ** 2,
            )
    return None


states = {
    s[0][3:]: s[2]
    for s in (
        l.split("\t") for l in (src / "states").read_text(encoding="utf8").splitlines()
    )
    if s[0].startswith("IN.")
}
refs = defaultdict(list)
centres = []
water = []
hills = set(
    "Darjeeling|Kalimpong|Kurseong|Kodaikanal|Manali|Shimla|Ooty|Udagamandalam|Mussoorie|Nainital|Ranikhet|Munnar|Coonoor|Gangtok|Kasauli|Pachmarhi|Dalhousie|Dharamshala|McLeod Ganj|Leh|Lansdowne|Gulmarg|Pahalgam|Auli|Yercaud|Tawang|Mahabaleshwar|Lonavala|Matheran|Mount Abu|Shillong|Araku Valley|Madikeri|Kufri|Srinagar|Chail|Kullu|Kausani|Almora|Chikmagalur|Chikkamagaluru|Saputara|Dhanaulti|Vagamon|Kotagiri|Idukki|Panchgani|Khandala|Kotdwara|Kasol|Kodaikanal|Mukteshwar|Ziro|Cherrapunji|Kohima|Aizawl|Wayanad|Ootacamund|Kurseong|Yelagiri|Kedarnath|Badrinath|Narkanda|Katra|Tirupati|Ayodhya|Hampi|Campbell Bay|Amaravati|Araku|Joshimath|Pelling|Spiti|Kaza|Jibhi|Tirthan|Chopta|Lachen|Lachung|Varkala|Sakleshpur|Mawlynnong|Gokarna|Dandeli|Rajgir|Nandi Hills|Yuksom|Naukuchiatal|Kausani|Amarkantak|Bhimtal|Dharamsala|Chitrakoot|Haflong|Chikhaldara|Mirik|Sonamarg|Chakrata|Sandakphu|Kundadri".lower().split(
        "|"
    )
)
with zipfile.ZipFile(src / "IN.zip") as z:
    for l in z.open("IN.txt"):
        s = l.decode().split("\t")
        if s[7] in ("GHAT", "FLLS") and s[2] != "Guptar Ghat":
            water.append(
                [
                    -int(s[0]),
                    s[2],
                    float(s[4]),
                    float(s[5]),
                    "ghat" if s[7] == "GHAT" else "waterfall",
                    [s[1]],
                    "",
                ]
            )
        if (
            s[6] != "P"
            or s[7] not in ["PPL", "PPLA", "PPLA2", "PPLA3", "PPLC"]
            or s[10] not in states
        ):
            continue
        y, x = float(s[4]), float(s[5])
        if int(s[14]) >= 1000 or s[2].lower() in hills or s[7] != "PPL":
            refs[grid(y, x)].append((s[2], y, x, states[s[10]]))
            if int(s[14]) >= 5000 or s[2].lower() in hills or s[7] != "PPL":
                centres.append([s[2], y, x, states[s[10]], [], int(s[14])])
rows = {}
for zone in ("central", "northern", "north-eastern", "eastern", "western", "southern"):
    f = src / (zone + ".jsonl")
    if not f.exists() and "--partial" in sys.argv:
        continue
    for line in f.open(encoding="utf8"):
        i, n, y, x, k, a, w = json.loads(line)
        if i in rows or i == 1688437083:
            continue
        if k in ["town", "city"]:
            ref = near(y, x, refs)
            centres.append(
                [n, y, x, ref[3] if ref else "India", a, 1 if k == "city" else 0]
            )
        else:
            rows[i] = [i, n, y, x, k, a, w]
cities = []
citygrid = defaultdict(list)
byname = defaultdict(list)
for n, y, x, state, a, pop in sorted(centres, key=lambda c: -c[5]):
    match = next(
        (
            j
            for j in byname[norm(n)]
            if (cities[j][1] - y) ** 2 + (cities[j][2] - x) ** 2 < 0.016
        ),
        None,
    )
    if match is not None:
        cities[match][4] = list(dict.fromkeys(cities[match][4] + a))[:5]
        continue
    j = len(cities)
    byname[norm(n)].append(j)
    if n in ("Kausani", "Mukteshwar") and 29 < y < 30 and 79 < x < 80:
        state = "Uttarakhand"
    if n == "Sonamarg" and 34 < y < 35 and 75 < x < 76:
        state = "Jammu and Kashmir"
    cities.append([n, y, x, state, a])
    citygrid[grid(y, x)].append((j, y, x))
for n, alias in {
    "Cherrapunjee": "Cherrapunji",
    "Darjiling": "Darjeeling",
    "Lonavla": "Lonavala",
    "Abu": "Mount Abu",
    "Kulu": "Kullu",
    "Simla": "Shimla",
    "Bengaluru": "Bangalore",
    "Mumbai": "Bombay",
    "Varanasi": "Kashi",
    "Prayagraj": "Allahabad",
    "Udagamandalam": "Ooty",
    "Puducherry": "Pondicherry",
    "Madikeri": "Coorg",
    "Kochi": "Cochin",
    "Ayodhya": "अयोध्या",
    "Mysuru": "Mysore",
    "Kolkata": "Calcutta",
    "Chennai": "Madras",
    "Chikkamagaluru": "Chikmagalur",
    "Visakhapatnam": "Vizag",
}.items():
    for j in byname[norm(n)]:
        cities[j][4].append(alias)
extra = json.loads(Path(__file__).with_name("extra.json").read_text(encoding="utf8"))
tiles = defaultdict(list)
lookup = defaultdict(list)
seen = defaultdict(list)
for i, n, y, x, k, a, w in (
    extra + sorted(rows.values(), key=lambda v: (not v[6], v[0])) + water
):
    if i == 18839572100:
        n = "Ayodhya Archaeological Site"
    if i == 1473715163:
        a += ["Hanumangarhi", "Hanuman Garhi"]
    if i == 1687662585:
        a += ["Dasharath Mahal", "Dashrath Mahal"]
    if i == 889766587:
        a += ["Ram Mandir", "Ram Lalla", "Ram Janmabhoomi"]
    key = norm(n)
    if not key or any(
        (oy - y) ** 2 + (ox - x) ** 2 < (0.0001 if i < 0 else 0.000002)
        for oy, ox in seen[key]
    ):
        continue
    seen[key].append((y, x))
    c = near(y, x, citygrid)
    record = [
        i,
        n,
        y,
        x,
        k,
        a,
        w,
        (
            byname["ayodhya"][0]
            if i in [900001, 900002, 900003, 900004]
            else c[0] if c else -1
        ),
    ]
    tiles[int(y) * 100 + int(x)].append(record)
    for bucket in {
        (ord(t[0]) * 31 + ord(t[1])) % 251 for v in [n] + a if len(t := norm(v)) >= 2
    }:
        lookup[bucket].append(record)
out.mkdir(exist_ok=True)
for group, items in [("cells", tiles), ("names", lookup)]:
    (out / group).mkdir(exist_ok=True)
    for key, data in items.items():
        write(group + "/" + str(key), data)
write(
    "index",
    {
        "cities": cities,
        "cells": {k: len(v) for k, v in tiles.items()},
        "names": list(lookup),
        "count": sum(map(len, tiles.values())),
    },
)
print(
    len(cities), "centres", sum(map(len, tiles.values())), "sites", len(tiles), "cells"
)
print(Counter(v[4] for vs in tiles.values() for v in vs))
