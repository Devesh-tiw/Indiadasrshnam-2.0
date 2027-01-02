"""Build simplified Ayodhya context from the central-zone extract for unreliable connections."""

import osmium as o, json, sys
from pathlib import Path

kinds = {
    "highway": "primary secondary tertiary motorway trunk primary_link secondary_link",
    "waterway": "river canal",
    "railway": "rail",
    "natural": "water",
    "landuse": "forest",
    "leisure": "park",
}
pairs = [(k, v) for k, values in kinds.items() for v in values.split()]
paths = {}
for w in (
    o.FileProcessor(sys.argv[1], o.osm.NODE | o.osm.WAY)
    .with_locations("flex_mem")
    .with_filter(o.filter.EntityFilter(o.osm.WAY))
    .with_filter(o.filter.TagFilter(*pairs))
):
    if not w.nodes or not w.nodes[0].location.valid():
        continue
    if not (26.60 < w.nodes[0].lat < 27.00 and 81.90 < w.nodes[0].lon < 82.5):
        continue
    kind = next(
        w.tags[k] for k, values in kinds.items() if w.tags.get(k) in values.split()
    )
    points = [[round(n.lat, 5), round(n.lon, 5)] for n in w.nodes if n.location.valid()]
    if not any(26.675 < y < 26.92 and 81.96 < x < 82.37 for y, x in points):
        continue
    if len(points) > 1:
        paths.setdefault(kind, []).append(points)
out = Path(__file__).resolve().parents[1] / "vendor/ayodhya.json"
out.write_text(json.dumps(paths, separators=(",", ":")))
print({k: len(v) for k, v in paths.items()})
