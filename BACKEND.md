# AuctionX API

The backend is a Node.js HTTP service (`server/server.mjs`) backed by **MySQL** (`mysql2` + `server/schema.sql`) with automatic fallback to `data/auctionx.json` when a local MySQL server is not running.

## Database (MySQL)

- Schema file: `server/schema.sql` (`users`, `sessions`, `auctions`, `bids`, `watchlists` tables in database `auctionx`)
- Adapter: `server/db.mjs`
- Environment variables (see `.env.example`):
  - `MYSQL_URL` or `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`
  - `MYSQL_REQUIRED=true` to require MySQL without falling back to `data/auctionx.json`
  - `USE_MYSQL=false` to force JSON file storage

On startup with MySQL running, `server/db.mjs` creates the database/tables if missing and seeds initial auctions (or imports existing records from `data/auctionx.json` if `auctions` is empty).

## Running Locally

Start the API and Vite in separate terminals:

```sh
npm run server
npm run dev
```

Or build and serve both frontend and API together on one port:

```sh
npm run build
npm start
```

The API listens on port `3001` by default (`PORT` or `API_PORT`). Vite proxies `/api` requests to it. Set `AUCTIONX_DATA_FILE` to choose another JSON fallback file.

## Render demo deployment

The root `render.yaml` defines a free Node web service that builds the frontend and serves it with the API from the same origin. It uses the JSON store for a simple demo deployment. Render's free service can sleep when idle, and its local files are not durable, so demo accounts, bids, and listings can be lost after a restart or redeploy. Do not use this setup for production or real user data.

For persistent data, configure a managed MySQL database, set `MYSQL_URL` and `MYSQL_REQUIRED=true` in Render, and remove the `USE_MYSQL=false` setting from the service.

## Routes

- `GET /api/health` — service health and active database mode (`mysql` or `json`).
- `GET /api/state` — auctions, bid history, and the signed-in user's watchlist/profile.
- `POST /api/auth` — create an account with `name`, `email`, and `password`, or sign in with `email` and `password`. Returns a bearer token.
- `POST /api/auth/logout` — invalidate the current token.
- `POST /api/auctions` — create a listing (authenticated).
- `POST /api/auctions/:id/bids` — place a validated bid inside a MySQL transaction (authenticated); extends auctions by 30 seconds when a bid arrives in the final 30 seconds.
- `PUT /api/watchlist/:id` — toggle an auction in the signed-in user's watchlist.
- `PATCH /api/profile` — update the signed-in user's display name.
- `GET /api/admin` — authenticated overview data.

This is a local project backend, not a production deployment: sessions do not expire automatically, and there is no payment, email, or administrator role system.
