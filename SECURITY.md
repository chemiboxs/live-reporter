# Backend Security

## Request pipeline (in order)

```
Request → CORS → JSON parse → Log → Active sender check → Global rate limit → Per-sender rate limit → Auth token → Handler
```

## CORS

| Property | Value |
|---|---|
| Allowed origin | `http://localhost:5173` |
| Allowed headers | `Content-Type`, `Authorization` |

## JSON body size

| Limit | Enforced by |
|---|---|
| 100 KB | `express.json({ limit: "100kb" })` |

## Rate limiting (`POST /api/push-result`)

| Layer | Window | Max requests | Scope | Purpose |
|---|---|---|---|---|
| Active senders | 3 min inactivity timeout | 300 unique IPs | All senders | Prevents slot exhaustion by long-running tests |
| Global | 1 min | 1000 | All senders | Circuit breaker against traffic spikes |
| Per-sender | 1 min | 200 | Per IP | Fair allocation between senders |

Stale IPs are cleaned from the active senders set every 30 seconds.

## Authentication

| Layer | Method | Token source |
|---|---|---|
| HTTP API (`/api/*`) | Header or query param | `Authorization` header or `?token=` query param, compared against `WS_TOKEN` env var |
| WebSocket | Query param | `?token=` in the connection URL, compared against `WS_TOKEN` env var |

Both return 401 `Unauthorized` on failure. WebSocket connections are closed with code 1008.

## WebSocket

| Setting | Value |
|---|---|
| Max message payload | 100 KB |

## Redis

| Setting | Value |
|---|---|
| Max memory | 1 GB |
| Eviction policy | `allkeys-lru` |
| Key TTL | 4 hours |

At max request body (100 KB), the 1 GB limit holds ~10,000 requests before LRU eviction kicks in. With realistic payloads (1–6.5 KB), ~160,000–1,000,000 requests fit within the limit.

## Health endpoint

`GET /health` returns:

```json
{
  "status": "ok",
  "uptime": 123,
  "redis": "connected",
  "wsClients": 2
}
```

## Future improvements

### Payload schema validation

The handler accepts two request shapes (test result and workflow completion). Add a discriminated union via Zod to reject malformed payloads before processing:

```js
import { z } from "zod";

const TestResult = z.object({
  workflow_id: z.string().min(1),
  workflow_name: z.string().optional(),
  test_id: z.string().min(1),
  status: z.enum(["passed", "failed", "broken", "skipped", "pending"]),
  duration: z.number().min(0),
  error: z.string().nullable().optional(),
  fe_pr_id: z.string().optional(),
  rerun: z.boolean().optional(),
}).strict();

const Completion = z.object({
  workflow_id: z.string().min(1),
  workflow_name: z.string().optional(),
  completed: z.literal(true),
  fe_pr_id: z.string().optional(),
}).strict();

const PushResult = z.union([TestResult, Completion]);
```

### HTTPS

Current setup serves plain HTTP on localhost. For deployment, terminate TLS at a reverse proxy (nginx, Caddy) or use a Node.js HTTPS server. The WebSocket connection upgrades over HTTPS automatically.

### Security headers

Add [helmet](https://helmetjs.github.io/) for standard security headers (CSP, X-Frame-Options, HSTS, etc.):

```js
import helmet from "helmet";
app.use(helmet());
```

### WebSocket per-client rate limit

The current 100 KB `maxPayload` prevents oversized messages but not a flood of small messages. Add a per-client message counter on the `ws` `message` event with a sliding window to drop excessive traffic.

### Trust proxy

When running behind a reverse proxy, enable trust proxy so `req.ip` reflects the real client IP rather than the proxy's IP:

```js
app.set("trust proxy", 1);
```

### Environment validation at startup

Fail fast when required environment variables are missing:

```js
if (!process.env.WS_TOKEN) {
  console.error("FATAL: WS_TOKEN environment variable is required");
  process.exit(1);
}
```

### Request IDs

Assign a unique ID to each request for log correlation across auth, rate limiting, and handler stages:

```js
import { randomUUID } from "node:crypto";
app.use((req, res, next) => {
  req.id = randomUUID().slice(0, 8);
  res.setHeader("X-Request-ID", req.id);
  next();
});
```
