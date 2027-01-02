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
3. Choose **Circuits** to see a route. **Plan a trip** creates a sample schedule and estimates accommodation costs.
4. On mobile, switch between list and map views. Select the BharatDarshnam logo to clear filters.

Hotel names, prices, ratings, route lines and travel information are illustrative. The buttons link out to search services. This prototype has no live hotel inventory, booking integration or AI backend.

## Find a trip within budget

Choose **Budget** above the destination cards. Pick a departure city, total budget and trip length. Adjust the example rates for daily expenses and travel. The count updates as you type. Apply the budget to filter cards and map pins, then open **Breakdown** to see the costs. Clear the trip budget to keep your other filters.

Each estimate covers one traveler visiting one destination. It adds the cheapest sample room for each overnight stay (three nights on a four-day trip), daily spending for every day and a per-kilometre allowance for twice the straight-line distance. Circuit stops are evaluated individually. Actual road distances, fares, taxes and availability can differ.

## Source

The active interface uses `index.html`, `style.css` and native JavaScript modules in `js/`. Edit places and circuits in `src/data/destinations.js`. Local photographs are in `public/images/`. Browser storage keeps favorites and theme settings. The static site requires no package installation. The optional preview and export scripts use only built-in Node modules.

Leaflet, Lucide icons, Manrope and the Natural Earth land outline from world-atlas are included under `vendor/` with licenses. Online map tiles come from OpenStreetMap. Directions use browser location and the public OSRM routing service. Audio requires a browser voice. Use HTTPS or localhost for location and clipboard access.

Before a production launch, arrange appropriate map and routing services, confirm branding and travel data, and connect verified hotel inventory.
