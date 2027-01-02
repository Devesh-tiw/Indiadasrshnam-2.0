#!/usr/bin/env bash
# Build from regional bulk releases. Reuse successful downloads and extraction work.
set -euo pipefail
cd "$(dirname "$0")/.."
cache="${1:-.source-data}"
mkdir -p "$cache"
download() {
  if [[ ! -s "$2" ]]; then
    curl --fail --location --retry 3 "$1" --output "$2.part"
    mv "$2.part" "$2"
  fi
}
download https://download.geonames.org/export/dump/IN.zip "$cache/IN.zip"
download https://download.geonames.org/export/dump/admin1CodesASCII.txt "$cache/states"
for zone in central northern eastern north-eastern southern western; do
  data="$cache/$zone"
  if [[ ! -s "$data.jsonl" ]]; then
    download "https://download.geofabrik.de/asia/india/$zone-zone/$zone-zone-latest.osm.pbf" "$data.osm.pbf"
    python tools/extract.py "$data.osm.pbf" > "$data.jsonl.part"
    mv "$data.jsonl.part" "$data.jsonl"
  fi
done
python tools/river.py "$cache/central.osm.pbf"
python tools/build.py "$cache"
node tools/check.js
