# Bharat Darshnam

Explore India by city, landmark or current location. The original map, photo guides, saved places, audio, theme and seven routes are retained. City results combine the guides with a separate atlas of mapped points. The atlas has coordinates, categories, aliases and source links. Imported places do not inherit invented ratings, prices, descriptions or opening hours.

## Run

Use Node.js 20 or later. From the unzipped project directory run the following command.

```bash
node serve.js
```

Visit [the local app](http://127.0.0.1:5173). No packages, account, API key or database setup are needed. Stop the server with Ctrl+C. Open the separately provided portable HTML directly in a browser if you prefer a one-file demo. Opening the source index.html directly will block JavaScript modules in many browsers.

## Try the map

1. Tap **Ayodhya**, then **Ghats**. Start at 15 km for Guptar Ghat, Naya Ghat and Ram Ki Paidi. Change to 2 km to explore the riverfront near the search centre. The search centre is a reference coordinate, not a city boundary.
2. Enter **Guptarghat**, **Nayaghat**, **राम की पैड़ी** or **Ayodhya ghat**. Spellings depend on the available aliases. When several cities share a name, tap the one matching your state.
3. Tap **Hill stations** and choose Manali or Munnar. The picker is a shortlist. Type a town directly to search beyond it. Use the filter button to pick an exact type such as a waterfall or viewpoint.
4. Select **Near me** and allow location access. Choose a radius between 2 and 100 km. Results are ordered by straight-line distance, which may differ considerably from driving distance. City discovery puts guides and selected landmarks first.
5. Tap a numbered cluster to zoom. Drag to another location, zoom to city level and use **Search this area**. Tap an individual place to find directions, nearby stays or other places around that point. Tap a heart to save it on this browser. The logo returns to the initial view.

GPS works best over HTTPS or localhost. The site also works with manual search if permission is denied. The standalone HTML embeds the catalogue and guide photos. A lightweight local map of roads, water and parks near Ayodhya stays visible underneath the online map. Detailed map tiles, routing and external links require internet. Location estimates use the public OSRM service when you request directions. There is no account sync, booking engine or AI service.

## Build and check

```bash
npm test
npm run build
python tools/portable.py Bharat-Darshnam.html
```

The first two use only Node.js. The optional last step uses Python 3.10+ and the current module names to embed the assets into one demo file. Use the static dist directory for hosting, which loads the compact city index first and requests only relevant data files. Deploy the entire folder together. The portable file has a larger initial download.

## Data management

- **src/data/destinations.js** contains the 35 existing guides and itineraries. Hotel prices and schedules are samples. The original historical year filter includes traditional dates. It and the budget filter only select guides with matching metadata.
- **atlas/index.json** stores search centres, coordinates, state labels, aliases, cell counts and search buckets. City labels are approximate. Neighbouring areas and duplicate landmarks can appear.
- **atlas/cells** stores one file per populated one-degree square. Each record has ID, title, latitude, longitude, kind, aliases, Wikidata reference and nearest centre index. **atlas/names** contains derived search buckets so a name search need not download the entire atlas. Do not edit these generated files by hand.
- **tools/extra.json** holds additions. Use the same seven source fields before centre assignment. Choose a unique integer ID in the reserved local range starting at 900005. Keep a source in SOURCES.md and update localDetail in js/app.js for the new source. OpenStreetMap nodes use twice the source ID, closed ways twice the ID plus one. GeoNames water features use negative IDs.
- **tools/extract.py** selects named nodes and closed ways. The latter use approximate bounding-box centres. The importer ignores relations and unnamed sites. **tools/build.py** merges regions and normalises names. Nearby matches are filtered by name and distance. Counts are catalogue entries, not verified unique visitor destinations.

The catalogue is included. For an optional refresh, allow several GB of disk space, install Python 3.10+, Bash, curl and Node.js, then run the following commands in a virtual environment.

```bash
python -m pip install -r tools/requirements.txt
bash tools/refresh.sh .source-data
```

This caches downloads. Pass a new cache directory to fetch a later snapshot. After editing extras with a populated cache, run `python tools/build.py .source-data` followed by `npm test`. The checks cover record IDs, coordinates, cell membership, assets, circuits, alternate names and example city searches. Review new pins and local conditions before publishing. Read [data credits and licensing](SOURCES.md).
