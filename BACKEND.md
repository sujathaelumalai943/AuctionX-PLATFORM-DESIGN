# AuctionX API

The backend is a dependency free Node.js HTTP service. It stores account hashes, sessions, auctions, bids, and watchlists in `data/auctionx.json` (created on first write). Keep this file private and back it up with the rest of the application data.

Start the API and Vite in separate terminals:

```sh
npm run server
npm run dev
```

The API listens on port 3001 by default. Vite proxies `/api` requests to it. Set `API_PORT` to change the API port and update the proxy in `vite.config.ts` to match. Set `AUCTIONX_DATA_FILE` to choose another data file.

## Routes

- `GET /api/health` — service health.
- `GET /api/state` — auctions, bid history, and the signed-in user's watchlist/profile.
- `POST /api/auth` — create an account with `name`, `email`, and `password`, or sign in with `email` and `password`. Returns a bearer token.
- `POST /api/auth/logout` — invalidate the current token.
- `POST /api/auctions` — create a listing (authenticated).
- `POST /api/auctions/:id/bids` — place a validated bid (authenticated); extends auctions by 30 seconds when a bid arrives in the final 30 seconds.
- `PUT /api/watchlist/:id` — toggle an auction in the signed-in user's watchlist.
- `PATCH /api/profile` — update the signed-in user's display name.
- `GET /api/admin` — authenticated overview data.

This is a local project backend, not a production deployment: sessions do not expire automatically, the JSON store is intended for a single server process, and there is no payment, email, or administrator role system.
