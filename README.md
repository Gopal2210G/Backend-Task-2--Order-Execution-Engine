# Order Execution Engine (Mock Implementation)

Overview
- This project implements a mock Order Execution Engine (Market orders only) with DEX routing (simulated Raydium & Meteora), a queue processing system (concurrency 10, rate limit 100/min), and WebSocket streaming for order lifecycle events.

Why Market Order
- I chose Market Orders because they focus on immediate execution and showcase DEX routing and real-time lifecycle updates clearly. The same engine can be extended to Limit/Sniper orders by adding a planner that watches price feeds and enqueues orders when conditions match.

Quickstart
- Install: `npm install`
- Run: `npm run dev` (needs Node 18+)
API

- POST `/api/orders/execute`
  - Submit an order via HTTP POST. JSON body required: `{"tokenIn":"A","tokenOut":"B","amount":1}`. Returns `{ "orderId": "<uuid>" }` on success.

- WebSocket `/ws/orders`
  - Connect to this endpoint to subscribe to an existing `orderId` or submit & stream an order in the same connection.
  - To subscribe to an existing order: send `{ "orderId": "<uuid>" }` and the server will immediately return `{ orderId, status: 'subscribed', current: <dbRow> }` followed by live updates if any.
  - To submit & stream on the same connection: send the full order JSON `{ "tokenIn": "A", "tokenOut": "B", "amount": 1 }`. The server will stream lifecycle events: `pending`, `routing`, `building`, `submitted`, `confirmed`, `failed`.

Detailed run steps (PowerShell)

1) Clone & install

```powershell
cd C:\path\to\e_backend\e_backend
npm install
```

2) Run tests (uses in-memory SQLite so no files are written)

```powershell
npm test
```

3) Run dev server

```powershell
npm run dev
# server will listen at http://0.0.0.0:3000
```

4) Submit an order (HTTP POST)

```powershell
$body = @{ tokenIn = "A"; tokenOut = "B"; amount = 1 } | ConvertTo-Json
Invoke-RestMethod -Uri http://localhost:3000/api/orders/execute -Method Post -Body $body -ContentType 'application/json'
```

Response will be `{ "orderId": "<uuid>" }`.

5) Subscribe to updates (WebSocket)

Using the WebSocket client `wscat` (recommended interactive):

```powershell
npx wscat -c ws://localhost:3000/ws/orders



# then paste either
#{ "orderId": "<uuid>" }       # to subscribe to an existing order
#{ "tokenIn":"A","tokenOut":"B","amount":1 }  # to submit & stream on same connection
```

Browser example (Console)

```js
const ws = new WebSocket('ws://localhost:3000/ws/orders');
ws.onmessage = ev => console.log('msg', JSON.parse(ev.data));
ws.onopen = () => ws.send(JSON.stringify({ tokenIn: 'A', tokenOut: 'B', amount: 1 }));
```

Helper scripts (inside `scripts/`)

- `scripts/ws-client.js <orderId>` — Node client that subscribes to an order and pretty-prints messages.
- `scripts/get-order.js <orderId>` — Reads `orders.db` and prints the persisted row.
- `scripts/e2e.js` — Posts an order and subscribes to it end-to-end, printing lifecycle events.

Environment variables

- `NODE_ENV=test` — tests automatically use an in-memory SQLite DB (no files created).
- `ORDERS_DB` — override the sqlite DB file path (default `orders.db`). Example:

```powershell
$env:ORDERS_DB = 'orders.db'; npm start
```

Notes & behavior

- Order type: Market orders are implemented. The engine can be extended to Limit/Sniper orders by adding a scheduler/planner that watches price feeds and enqueues orders when conditions match.
- Slippage: Orders accept an optional `slippage` field (fraction, e.g., `0.01` for 1%). The engine enforces slippage on execution: if executed price deviates beyond allowed slippage the order will be marked `failed`.
- HTTP → WebSocket: WebSocket handshakes use an HTTP GET with Upgrade header (not POST). For that reason the server exposes both a POST endpoint to create orders and a `/ws/orders` endpoint where clients can either submit & stream or subscribe to an existing `orderId`. This is a practical, standard pattern for real-time APIs.
- Persistence: By default the server persists to `orders.db`. Tests use an in-memory DB to avoid file creation.

Next steps (optional)

- Replace SQLite with Postgres for production and add migrations.
- Add an integration test that starts the server and exercises POST→WS end-to-end (there is an `e2e.js` helper already in `scripts/`).

Note on HTTP → WebSocket: WebSocket handshakes start as an HTTP GET with an Upgrade header (not a POST), so upgrading the same POST connection is not practical. This project exposes a POST to submit orders and a `/ws/orders` endpoint where clients can connect and either subscribe to an existing `orderId` or submit & stream an order over the same WebSocket connection.

Tests
- Run `npm test` to run Jest tests (includes routing and queue lifecycle tests).
