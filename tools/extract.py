"""Read an OpenStreetMap PBF and output one line per named site."""

import osmium as o, sys, json, re

types = {
    "tourism": "attraction museum viewpoint gallery zoo theme_park aquarium artwork picnic_site",
    "historic": "fort castle ruins monument memorial archaeological_site palace tomb temple city_gate battlefield monastery",
    "natural": "beach peak cave_entrance hot_spring spring volcano",
    "waterway": "waterfall",
    "leisure": "park garden water_park nature_reserve",
    "water": "lake",
    "amenity": "place_of_worship",
    "place": "town city",
    "boundary": "national_park",
    "man_made": "lighthouse",
    "building": "temple shrine mosque monastery cathedral church gurudwara",
}
pairs = [(k, v) for k, vs in types.items() for v in vs.split()]


def clean(s):
    return " ".join(re.sub(r"[<>\x00-\x1f]", "", s).split())[:120]


def emit(obj):
    t = dict(obj.tags)
    n = clean(t.get("name:en") or t.get("name") or "")
    if len(n) < 2 or n.lower() in (
        "temple",
        "church",
        "mosque",
        "park",
        "garden",
        "mandir",
        "masjid",
        "view point",
        "viewpoint",
        "मंदिर",
        "शिव मंदिर",
        "मन्दिर",
        "हनुमान मंदिर",
        "शिव मन्दिर",
        "हनुमान मन्दिर",
    ):
        return
    k = next(
        (t[key] for key, values in types.items() if t.get(key) in values.split()), None
    )
    if not k:
        return
    if re.search(r"\bghat(s)?\b|घाट", n, re.I) and k not in (
        "town",
        "city",
        "peak",
        "place_of_worship",
    ):
        k = "ghat"
    if k == "place_of_worship":
        k = {
            "hindu": "temple",
            "muslim": "mosque",
            "christian": "church",
            "sikh": "gurdwara",
            "buddhist": "buddhist_site",
            "jain": "jain_temple",
        }.get(t.get("religion"), k)
    if obj.is_node():
        x, y = obj.location.lon, obj.location.lat
    else:
        if k in ("town", "city") or not obj.is_closed():
            return
        xy = [(v.lon, v.lat) for v in obj.nodes if v.location.valid()]
        if not xy:
            return
        x, y = [(min(a) + max(a)) / 2 for a in zip(*xy)]
    aliases = list(
        dict.fromkeys(
            clean(t[a])
            for a in ("name", "name:hi", "alt_name", "old_name")
            if a in t and t[a] != n
        )
    )
    print(
        json.dumps(
            [
                obj.id * 2 + int(obj.is_way()),
                n,
                round(y, 5),
                round(x, 5),
                k,
                aliases,
                t.get("wikidata", ""),
            ],
            ensure_ascii=False,
            separators=(",", ":"),
        )
    )


for obj in (
    o.FileProcessor(sys.argv[1], o.osm.NODE | o.osm.WAY)
    .with_locations("flex_mem")
    .with_filter(o.filter.TagFilter(*pairs))
):
    emit(obj)
