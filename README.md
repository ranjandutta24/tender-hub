# TenderHub

One list of the tenders currently open on Indian government e-procurement portals,
in the spirit of TenderTiger.

| Portal | How it is read | Status |
|---|---|---|
| **GeM** (bidplus.gem.gov.in) | The JSON feed behind the public "All Bids" page | Live |
| **CPPP** (eprocure.gov.in/cppp) | Public "Latest Active Tenders" table, up to 5 pages | Live* |
| **eProcure central GePNIC** (eprocure.gov.in/eprocure/app) | Public "Latest Active Tenders" page | Live* |
| **West Bengal** (wbtenders.gov.in) | Public "Latest Active Tenders" page (GePNIC) | Live* |
| **IREPS** (ireps.gov.in) | Search is behind captcha/OTP, so it is shown as a link to the portal | Portal link |

\* Parser checked against sample markup only — see "Verifying" below.

## Run (Windows / any OS, Node 20+)

```bash
npm install
npm start          # starts the API (:4400) AND the Angular dev server (:4200)
npm run start:lan  # same, but reachable from other devices, e.g. http://192.168.x.x:4200
```

`npm start` runs both processes. If you'd rather run them separately: `npm run api` and `npm run ui`.
A **500 on /api/tenders** in the browser means the API on port 4400 isn't running.

Single-process alternative: `npm run serve:all` builds the UI and serves UI + API on http://localhost:4400.

The **Sample data** switch in the header shows labelled fake tenders so you can try the UI offline.

## Features
- Search across title, organisation, ref no. and tender ID (all words must match)
- Filter by portal (click the portal cards), closing window (24 h / 3 / 7 / 30 days), saved only
- Sort by closing soonest, newest published, or title
- Live countdown per tender (red < 24 h, amber < 3 days); expired tenders are hidden
- Star tenders to save them (stored in your browser); click a tender ID to copy it
- Per-portal health: Live / Unavailable (with the reason) / Portal only

## Adding more portals
`server/sources.json` already lists Odisha, Jharkhand, Defence and Coal India GePNIC portals with
`"enabled": false`. Any `…/nicgep/app` portal uses the same layout: copy an entry, change `id`,
`name`, `home` and `appUrl`, set `enabled: true`, restart `npm run api`.

Results are cached for `cacheMinutes` (15). **Refresh** forces a re-fetch.

## Notes
- Gov portals often have incomplete TLS certificate chains, so the server skips chain verification
  for these read-only fetches (`server/http.js`).
- GePNIC row links are session-based and can expire; copy the tender ID and use the portal's search.
- GeM dates are treated as IST.
- Portals change their markup from time to time; if a card shows "Unavailable", the error explains why.
  Parsers live in `server/adapters/`.

## Verifying
`npm run test:parsers` checks the CPPP/GePNIC table parser and the GeM adapter against sample responses.
