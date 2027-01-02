# BharatDarshnam 2.0

An independent travel discovery prototype. Explore 35 destinations across India on a map, preview seven circuits and find sample stays near a place.

## Run locally

With a recent Node.js installation, run this from the repository root.

```sh
node serve.js
```

Visit [the local preview](http://127.0.0.1:5173). Use Ctrl+C to stop. No package installation is needed. `npm run dev` starts the same server.

Run `npm run build` to copy the static site into `dist/`. Serve that folder over HTTP or HTTPS. Keep the directory layout intact for image, icon and module paths.

## Demo

1. Choose a photo pin or a destination card. Explore its history, listen to the guide, or open nearby stays.
2. Save a place and pan the map. Use **Search this area**, a category, or the era and nightly budget filters to narrow results.
3. Choose **Circuits** to see a suggested route. Under **Plan a trip**, select **Use circuit** for a preset itinerary or build your own journey.
4. On mobile, switch between list and map views. Select the BharatDarshnam logo to clear filters.

Hotel names, prices, ratings, route lines and travel information are illustrative. The buttons link out to search services. This prototype has no live hotel inventory, booking integration or AI backend.

## Find a trip within budget

Choose **Budget** above the destination cards. Pick a departure city, total budget and trip length. Adjust the example rates for daily expenses and travel. The count updates as you type. Apply the budget to filter cards and map pins, then open **Breakdown** to see the costs. Clear the trip budget to keep your other filters.

Each estimate covers one traveler visiting one destination. It adds the cheapest sample room for each overnight stay (three nights on a four-day trip), daily spending for every day and a per-kilometre allowance for twice the straight-line distance. Circuit stops are evaluated individually. Actual road distances, fares, taxes and availability can differ.

## Build a journey

Choose **Plan a trip** or **Add to journey** on a destination. Pick a departure city and add destinations by tapping map pins or using the stop selector. Use the arrows to reorder stops or × to remove one. A dashed line previews the stop order.

**Calculate route** sends the ordered coordinates to OSRM. A successful result shows a driving route, distance and duration for each leg. If the service fails, the planner labels straight-line estimates and omits driving time. A road route may end short of the attraction.

The draft assumes a solo round trip, one night per stop and a final day to return home. It uses the cheapest sample room at each stop and editable travel and daily rates. It does not check whether each leg fits into one day.

**Copy trip link** saves the departure city, stop order and cost settings in the URL. Open it and calculate again for a fresh estimate. A localhost link works only on a device running the same preview. To share across devices, serve the static export at a shared URL.

Run `npm test` to check the itinerary calculations, routing response handling and trip links without network access.

## Source

The active interface uses `index.html`, `style.css` and native JavaScript modules in `js/`. Edit places and circuits in `src/data/destinations.js`. Local photographs are in `public/images/`. Browser storage keeps favorites and theme settings. The static site requires no package installation. The optional preview and export scripts use only built-in Node modules.

Leaflet, Lucide icons, Manrope and the Natural Earth land outline from world-atlas are included under `vendor/` with licenses. Online map tiles come from OpenStreetMap. Directions use browser location and the public OSRM routing service. Audio requires a browser voice. Use HTTPS or localhost for location and clipboard access.

Before a production launch, arrange appropriate map and routing services, confirm branding and travel data, and connect verified hotel inventory.
