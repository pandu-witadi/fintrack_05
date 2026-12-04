# MERN + Fastify + React + Tailwind: Server Response Time Guide (Local Server)

**Goal:** minimize server response time and payload size.
**Environment:** the app runs on a **local server** (your own machine or an on-premise box / LAN), not a cloud platform. There is no CDN, no multi-region setup and no serverless here, so this guide focuses on what actually matters locally: database speed, Fastify configuration, CPU use, memory, serialization and payload size.

---

## Table of Contents

1. [How local differs from cloud](#1-how-local-differs-from-cloud)
2. [Step 1: Measure a baseline](#2-step-1-measure-a-baseline)
3. [Step 2: Local environment fixes (quick wins)](#3-step-2-local-environment-fixes-quick-wins)
4. [Step 3: Optimize MongoDB](#4-step-3-optimize-mongodb)
5. [Step 4: Optimize Fastify](#5-step-4-optimize-fastify)
6. [Step 5: Caching (no CDN needed)](#6-step-5-caching-no-cdn-needed)
7. [Step 6: Reduce payload size](#7-step-6-reduce-payload-size)
8. [Step 7: Run Node for maximum throughput](#8-step-7-run-node-for-maximum-throughput)
9. [Step 8: Optional local reverse proxy (Nginx/Caddy)](#9-step-8-optional-local-reverse-proxy-nginxcaddy)
10. [Step 9: Frontend (React + Tailwind) tuning](#10-step-9-frontend-react--tailwind-tuning)
11. [Step 10: Monitoring and regression checks](#11-step-10-monitoring-and-regression-checks)
12. [Priority checklist](#12-priority-checklist)
13. [Complete reference server](#13-complete-reference-server)
14. [Common mistakes](#14-common-mistakes)

---

## 1. How local differs from cloud

| Topic | Cloud assumption | Local reality |
|---|---|---|
| Network latency to DB | 1-200 ms | Near zero (loopback), **so slow queries are your code or indexes, not the network** |
| CDN | Cache at the edge | Not available. Use HTTP caching, in-memory cache and optionally Nginx |
| Compression | Always worth it | Worth it only for **LAN/Wi-Fi/remote clients**. On pure `localhost` it can cost more CPU than it saves |
| Scaling | Add instances | Limited by your CPU cores and RAM, so use them fully (cluster/PM2) |
| Cold starts | Serverless problem | Not an issue, but keep the process warm and the DB pool warm |
| Hardware | Managed | **Your disk (SSD vs HDD), RAM and CPU are the limits** |

Takeaway: with near-zero network latency, the response time is almost entirely **DB query time + Node CPU time (serialization, validation, middleware)**. That is what we optimize.

---

## 2. Step 1: Measure a baseline

Never optimize blind. Record numbers before and after every change.

### 2.1 Load test with autocannon

```bash
# 100 connections, 30 seconds, one endpoint
npx autocannon -c 100 -d 30 http://127.0.0.1:3000/api/products
```

Record: **p50, p97.5, p99 latency, requests/sec, throughput (MB/s)**.

Also test with a realistic mix of endpoints (a script with several URLs, or `k6`):

```bash
# k6 alternative (install from https://k6.io)
k6 run --vus 50 --duration 30s load-test.js
```

### 2.2 Find the bottleneck with Clinic.js

```bash
npx clinic doctor -- node src/server.js    # event-loop, CPU, memory overview
npx clinic flame  -- node src/server.js    # flame graph: which functions use CPU
npx clinic bubbleprof -- node src/server.js # async delays
```

Run autocannon against the server while Clinic is running, then stop it and open the report.

### 2.3 Log per-request time

Fastify uses pino and logs `responseTime` per request by default. Keep it on while tuning.

### 2.4 Add a `Server-Timing` header to see DB vs total time

```js
// src/plugins/timing.js
import fp from "fastify-plugin";

export default fp(async (fastify) => {
  fastify.addHook("onRequest", async (req) => {
    req.startAt = process.hrtime.bigint();
  });

  fastify.addHook("onSend", async (req, reply, payload) => {
    const ms = Number(process.hrtime.bigint() - req.startAt) / 1e6;
    reply.header("Server-Timing", `total;dur=${ms.toFixed(1)}`);
    return payload;
  });
});
```

You can see the value in the browser DevTools, Network tab, Timing section.

### 2.5 Measure MongoDB separately

```js
// Mongoose: log slow queries
mongoose.set("debug", (coll, method, query) => {
  console.log(`[mongo] ${coll}.${method}`, JSON.stringify(query));
});
```

In `mongosh`:

```js
db.setProfilingLevel(1, { slowms: 20 });   // log queries slower than 20 ms
db.system.profile.find().sort({ ts: -1 }).limit(10).pretty();
```

Use `.explain("executionStats")` on each slow query (see Step 3).

---

## 3. Step 2: Local environment fixes (quick wins)

These are specific to running locally and often give big gains for free.

### 3.1 Use `127.0.0.1` instead of `localhost`

On Node 17+, `localhost` can resolve to IPv6 (`::1`) first. If MongoDB or your server only listens on IPv4, you get connection delays or retries.

```env
MONGO_URI=mongodb://127.0.0.1:27017/myapp
```

```js
await fastify.listen({ port: 3000, host: "127.0.0.1" }); // or "0.0.0.0" to allow LAN access
```

On the frontend, point your API base URL to `http://127.0.0.1:3000` or use a Vite proxy (see 10.6).

### 3.2 Run MongoDB natively, not in Docker (if on Windows/macOS)

Docker Desktop on Windows/macOS runs in a VM. Bind-mounted volumes and VM networking add latency, and disk I/O can be several times slower. If you must use Docker:

- Use a **named volume** for `/data/db`, not a bind mount to your project folder.
- On Windows, keep data in the WSL2 filesystem, not in `/mnt/c/...`.
- Native install on Linux has no such penalty.

### 3.3 Use an SSD and keep free RAM

- MongoDB's WiredTiger works best when your **working set (hot data + indexes) fits in RAM**.
- By default WiredTiger uses about 50% of (RAM minus 1 GB). If the machine also runs Node, the browser and other apps, cap it explicitly in `mongod.conf`:

```yaml
storage:
  wiredTiger:
    engineConfig:
      cacheSizeGB: 2      # adjust to your RAM
```

- Avoid swap usage. If the OS swaps, latency spikes unpredictably.

### 3.4 Use the latest Node.js LTS

Each LTS brings V8 speedups and a faster `fetch`/HTTP stack. Check with `node -v` and update if you're behind.

### 3.5 Run in production mode when benchmarking

```bash
NODE_ENV=production node src/server.js
```

- Never benchmark with `nodemon`, a debugger attached, or `--inspect`.
- Never benchmark with verbose logging on.
- Close heavy apps while testing, since they distort your results.

### 3.6 Turn off antivirus scanning for the project and DB data folders (Windows)

Real-time scanning of `node_modules` and MongoDB's data directory slows down startup and disk I/O. Add exclusions for both.

---

## 4. Step 3: Optimize MongoDB

On localhost, this is usually where 70-90% of your response time goes.

### 4.1 Add the right indexes

Index every field you **filter** and **sort** by. For compound indexes, follow the **ESR rule**: **E**quality fields first, then **S**ort, then **R**ange.

```js
// Query: { userId, status } sorted by createdAt desc
orderSchema.index({ userId: 1, status: 1, createdAt: -1 });
```

Verify with `explain`:

```js
const plan = await Order.find({ userId, status: "paid" })
  .sort({ createdAt: -1 })
  .explain("executionStats");

console.log(plan.executionStats);
```

Check for:

- `stage: "IXSCAN"` (good) and **not** `COLLSCAN` (bad)
- `totalDocsExamined` close to `nReturned`
- low `executionTimeMillis`

Other index tips:

- Remove unused indexes. Each one slows down writes and uses RAM.
- Use **partial indexes** for commonly filtered subsets (`{ partialFilterExpression: { active: true } }`).
- Use **covered queries** (index contains all projected fields) for the hottest endpoints.
- Make sure `autoIndex` is set deliberately. In production, create indexes via a migration script, not on every boot.

### 4.2 Use `.lean()` for read queries

Without `.lean()`, Mongoose builds full document objects with getters, setters and change tracking. That is expensive.

```js
const products = await Product.find({ category })
  .select("name price image")
  .lean();
```

Typically 3-5x faster and uses much less memory. Use full documents only when you need `.save()` or virtuals/methods.

### 4.3 Always use projection

```js
.select("name price image -_id")   // only return what the UI needs
```

Less data read from disk, less data to serialize, and a smaller response.

### 4.4 Use cursor-based pagination instead of `skip`

`skip(50000)` still walks past 50,000 documents.

```js
const filter = lastId ? { _id: { $gt: lastId } } : {};
const items = await Product.find(filter)
  .sort({ _id: 1 })
  .limit(20)
  .lean();

const nextCursor = items.length ? items[items.length - 1]._id : null;
return { items, nextCursor };
```

### 4.5 Eliminate N+1 queries

Bad:

```js
for (const order of orders) {
  order.user = await User.findById(order.userId); // N extra queries
}
```

Good:

```js
const ids = [...new Set(orders.map((o) => o.userId))];
const users = await User.find({ _id: { $in: ids } }).select("name").lean();
const map = new Map(users.map((u) => [String(u._id), u]));
orders.forEach((o) => (o.user = map.get(String(o.userId))));
```

Or use `$lookup` in an aggregation, or **denormalize** frequently needed fields (store `authorName` on the post). Avoid `populate()` on hot endpoints.

### 4.6 Count efficiently

- `countDocuments()` with a filter can be slow on big collections.
- Use `estimatedDocumentCount()` when an exact number is not needed.
- For "has more?" pagination, fetch `limit + 1` documents instead of counting.

### 4.7 Run independent queries in parallel

```js
const [user, stats, recent] = await Promise.all([
  User.findById(id).lean(),
  Stats.findOne({ userId: id }).lean(),
  Activity.find({ userId: id }).sort({ _id: -1 }).limit(10).lean(),
]);
```

### 4.8 Aggregation pipeline tips

- Put `$match` and `$sort` as early as possible so they can use indexes.
- Use `$project` to drop fields early.
- Precompute heavy aggregates (daily stats, totals) into a separate collection and update them on write or via a scheduled job.

### 4.9 Tune the Mongoose connection

```js
// Connect ONCE at startup, never per request
await mongoose.connect(process.env.MONGO_URI, {
  maxPoolSize: 20,            // tune: roughly 2-4x your CPU cores for a local box
  minPoolSize: 5,             // keep connections warm
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  autoIndex: process.env.NODE_ENV !== "production",
});
```

Bigger is not always better. A huge pool on a local machine just causes CPU contention in `mongod`.

### 4.10 Write performance

- Use `insertMany` / `bulkWrite` for batches, not loops of `save()`.
- Use `updateOne` with `$set` / `$inc` instead of fetch, modify, `save()`.
- For non-critical writes (analytics, logs), do not `await` them in the request path. Queue them or batch them (see 8.4).

---

## 5. Step 4: Optimize Fastify

### 5.1 Define response schemas (biggest Fastify-specific win)

With a response schema, Fastify uses `fast-json-stringify` instead of `JSON.stringify` (typically 2-3x faster) **and removes any field not in the schema**. That reduces payload size and prevents accidental data leaks.

```js
const productListSchema = {
  response: {
    200: {
      type: "object",
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              _id: { type: "string" },
              name: { type: "string" },
              price: { type: "number" },
              image: { type: "string" },
            },
          },
        },
        nextCursor: { type: ["string", "null"] },
      },
    },
  },
};

fastify.get("/api/products", { schema: productListSchema }, async (req) => {
  // ...query using lean + select
});
```

Tip: `_id` from `.lean()` is an `ObjectId`. `fast-json-stringify` with `type: "string"` will convert it using `toString()`/`toJSON`. Test the output once to confirm.

### 5.2 Define request schemas

Validate `body`, `querystring`, `params` and `headers` with JSON Schema. Fastify compiles them with Ajv at startup, so validation at runtime is very cheap. It also lets you cap values (for example `limit` max 50).

```js
const listQuery = {
  querystring: {
    type: "object",
    properties: {
      limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
      cursor: { type: "string" },
    },
  },
};
```

### 5.3 Return from async handlers

```js
// Good
fastify.get("/ping", async () => ({ ok: true }));

// Avoid mixing return + reply.send in async handlers
```

### 5.4 Keep logging cheap

```js
const fastify = Fastify({
  logger: {
    level: process.env.NODE_ENV === "production" ? "warn" : "info",
  },
});
```

- Do not log request/response bodies.
- Avoid `pino-pretty` in production or benchmarks, since it is slow.
- Logging to a file on a slow disk adds latency. Log to stdout and let the process manager handle it.

### 5.5 Use plugin encapsulation to limit hooks

Hooks (`onRequest`, `preHandler`, auth checks) run on every request in their scope. Register them only where needed:

```js
fastify.register(async (publicRoutes) => {
  publicRoutes.get("/api/products", listProducts);        // no auth hook
});

fastify.register(async (privateRoutes) => {
  privateRoutes.addHook("onRequest", fastify.authenticate); // auth only here
  privateRoutes.get("/api/me", getMe);
});
```

### 5.6 Never block the event loop

One blocking call stalls **all** requests.

Avoid in request handlers:

- `fs.readFileSync`, `execSync`, and other `*Sync` calls
- Large `JSON.parse` / `JSON.stringify` of multi-MB objects
- Heavy loops, sorting huge arrays, regex on big strings
- Sync crypto (`pbkdf2Sync`, `scryptSync`)

Do instead:

- Use async versions of everything.
- Offload CPU-heavy work to **worker threads** (`piscina`) or a job queue (BullMQ + Redis).
- Cache expensive results (Step 5).

Check event-loop health:

```js
import { monitorEventLoopDelay } from "node:perf_hooks";
const h = monitorEventLoopDelay({ resolution: 20 });
h.enable();
setInterval(() => console.log("loop p99 ms:", h.percentile(99) / 1e6), 10000);
```

### 5.7 Make auth cheap

- Verify JWTs with `@fastify/jwt`. It is a CPU-only check and takes microseconds.
- **Do not hit MongoDB on every request** to load the user. Put needed claims (id, role) in the token, or cache the user in memory for a short time.
- Hash passwords with `argon2` or `bcrypt` (async) **only** in register/login routes.

### 5.8 Use `@fastify/under-pressure`

Protects the server from degrading under overload by returning `503` quickly instead of making everyone slow:

```js
await fastify.register(import("@fastify/under-pressure"), {
  maxEventLoopDelay: 1000,
  maxHeapUsedBytes: 1_000_000_000,
  retryAfter: 5,
});
```

### 5.9 Serve static files efficiently

If Fastify serves the built React app:

```js
await fastify.register(import("@fastify/static"), {
  root: path.join(__dirname, "../client/dist"),
  maxAge: "1y",        // safe for hashed filenames
  immutable: true,
  index: false,        // handle index.html separately with no-cache
});
```

For `index.html`, use `Cache-Control: no-cache` so users always get the latest build. For better performance, let Nginx or Caddy serve static files (see Step 8).

### 5.10 Disable features you don't use

- Don't register unused plugins (`@fastify/cookie`, `@fastify/multipart`, etc.) globally.
- Set sensible limits: `bodyLimit`, `maxParamLength`.
- Keep `ajv` and `trustProxy` configuration minimal and explicit.

---

## 6. Step 5: Caching (no CDN needed)

Caching is the fastest optimization: the best query is the one you don't run.

### 6.1 In-process LRU cache (fastest, single instance)

```bash
npm i lru-cache
```

```js
import { LRUCache } from "lru-cache";

const cache = new LRUCache({
  max: 1000,          // max entries
  ttl: 60_000,        // 60 seconds
});

fastify.get("/api/categories", async () => {
  const hit = cache.get("categories");
  if (hit) return hit;

  const data = await Category.find().select("name slug").lean();
  cache.set("categories", data);
  return data;
});
```

Note: when you run multiple Node processes (cluster/PM2), each process has its own cache. For shared caching, use Redis.

### 6.2 Redis (shared cache across processes)

Install Redis locally (native, or via WSL2/Docker). Use `ioredis`:

```js
import Redis from "ioredis";
const redis = new Redis("redis://127.0.0.1:6379");

async function cached(key, ttlSec, loader) {
  const raw = await redis.get(key);
  if (raw) return JSON.parse(raw);

  const data = await loader();
  await redis.set(key, JSON.stringify(data), "EX", ttlSec);
  return data;
}

fastify.get("/api/products/:id", async (req) =>
  cached(`product:${req.params.id}`, 120, () =>
    Product.findById(req.params.id).lean()
  )
);
```

Rules:

- **Cache-aside**: check cache, then DB, then store with a TTL.
- **Invalidate on write**: `await redis.del(\`product:${id}\`)` after updates.
- Cache the **already-serialized JSON string** for the hottest endpoints to skip stringify work entirely.

### 6.3 HTTP caching headers

Lets the browser skip the request entirely or get a tiny `304`.

```js
// Public, rarely-changing data
reply.header("Cache-Control", "public, max-age=60, stale-while-revalidate=300");

// Private user data
reply.header("Cache-Control", "private, max-age=0, must-revalidate");
```

Add ETags so unchanged responses return `304 Not Modified` with no body:

```bash
npm i @fastify/etag
```

```js
await fastify.register(import("@fastify/etag"));
```

### 6.4 Deduplicate in-flight requests

If 50 clients hit the same uncached resource simultaneously, run one query and share the result:

```js
const inflight = new Map();

function dedupe(key, loader) {
  if (inflight.has(key)) return inflight.get(key);
  const p = loader().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
```

### 6.5 Warm the cache at startup

Preload hot data (categories, config, top products) right after the server starts, so the first user doesn't pay the cost.

### 6.6 Precompute heavy results

Dashboards, totals, leaderboards: compute them on a schedule (`node-cron`) or on write, store the result, and serve it directly.

---

## 7. Step 6: Reduce payload size

Smaller payloads mean less serialization CPU on the server, less transfer on the LAN/Wi-Fi, and less JSON parsing in the browser.

### 7.1 Send only needed fields

- Mongo projection (`.select(...)`) + Fastify response schema (5.1).
- Remove `__v`, `createdAt`/`updatedAt` if the UI doesn't use them, internal flags and `null` values.

### 7.2 Support field selection (optional)

```js
// GET /api/products?fields=name,price
const allowed = new Set(["name", "price", "image", "category"]);
const fields = (req.query.fields ?? "name,price")
  .split(",")
  .filter((f) => allowed.has(f))
  .join(" ");

return Product.find().select(fields).lean();
```

Always whitelist fields. Never pass user input straight into `select`.

### 7.3 Always paginate

- Default 20-50 items, enforce a **maximum** (schema `maximum: 50`).
- Never return an unbounded list.

### 7.4 Compression: use it wisely on a local server

Compression costs CPU and saves bandwidth. Decide based on **who connects**:

| Client location | Recommendation |
|---|---|
| Same machine (`localhost`) | **Skip compression**. Loopback is effectively free and compression only adds CPU time |
| LAN / Wi-Fi / VPN users | **Enable** it for JSON/text responses over ~1 KB |
| Over the internet (tunnel such as Cloudflare Tunnel/ngrok) | **Enable** with Brotli |

```bash
npm i @fastify/compress
```

```js
if (process.env.ENABLE_COMPRESSION === "true") {
  await fastify.register(import("@fastify/compress"), {
    global: true,
    threshold: 1024,                 // don't compress tiny responses
    encodings: ["br", "gzip"],       // Brotli preferred
    brotliOptions: {
      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 }, // low quality = fast
    },
  });
}
```

Keep Brotli quality low (3-5) for dynamic responses. High quality is slow. If Nginx/Caddy sits in front, compress there and disable it in Node.

### 7.5 Reduce round trips (often bigger than payload size)

Replace many small requests on page load with a single aggregated endpoint:

```
GET /api/dashboard   ->  { user, stats, recent, notifications }
```

Run the underlying queries with `Promise.all` (4.7).

### 7.6 Use IDs instead of nested objects

Return `categoryId` rather than the full category object when the client already has the category list cached.

### 7.7 Stream large responses

For exports or very large lists, stream instead of building one big object in memory:

```js
fastify.get("/api/export", async (req, reply) => {
  reply.header("Content-Type", "application/x-ndjson");
  const cursor = Product.find().select("name price").lean().cursor();

  const { Readable } = await import("node:stream");
  const stream = Readable.from(
    (async function* () {
      for await (const doc of cursor) yield JSON.stringify(doc) + "\n";
    })()
  );
  return reply.send(stream);
});
```

### 7.8 Binary formats (only if needed)

MessagePack or Protobuf can help for very large or high-frequency payloads. For typical APIs, schema + selective fields + (optional) compression is enough, and JSON stays simpler to debug.

---

## 8. Step 7: Run Node for maximum throughput

### 8.1 Use all CPU cores with PM2

A single Node process uses one core. Cluster mode runs one process per core.

```bash
npm i -g pm2
pm2 start src/server.js -i max --name api
pm2 save
pm2 monit
```

Or with an ecosystem file:

```js
// ecosystem.config.cjs
module.exports = {
  apps: [
    {
      name: "api",
      script: "src/server.js",
      instances: "max",          // or leave 1-2 cores for MongoDB on a shared machine
      exec_mode: "cluster",
      env: { NODE_ENV: "production", PORT: 3000 },
      max_memory_restart: "500M",
    },
  ],
};
```

Important on a local single machine: **MongoDB, Redis and Node share the same CPU**. If you start `max` Node workers, they can starve `mongod`. A good starting point is **cores - 1** (or cores - 2) for Node, then benchmark.

### 8.2 Set memory limits

```bash
node --max-old-space-size=1024 src/server.js
```

Set this according to available RAM so that Node doesn't push the system into swap.

### 8.3 Tune keep-alive

```js
const fastify = Fastify({
  keepAliveTimeout: 72_000,
  connectionTimeout: 0,
  trustProxy: true,   // only if behind Nginx/Caddy
});
```

Connection reuse avoids repeated TCP handshakes.

### 8.4 Move slow, non-critical work out of the request path

Emails, analytics, image processing, audit logs, PDF generation:

- Respond first, work later (queue with BullMQ + Redis, or a simple in-memory queue for small apps).
- Batch frequent small writes (flush logs/analytics every N seconds with `bulkWrite`).

### 8.5 Image and file handling

- Resize/convert images once at upload (using `sharp` in a worker), never per request.
- Serve uploaded files as static files with long cache headers, not through DB queries or Node streams if you can avoid it.

---

## 9. Step 8: Optional local reverse proxy (Nginx/Caddy)

Worth it if multiple users connect over the LAN, or you want to serve the React build and cache API responses efficiently.

Benefits: static file serving without touching Node, HTTP/2, gzip/Brotli outside Node, keep-alive pooling, and optional micro-caching.

Example Nginx config:

```nginx
upstream api {
  server 127.0.0.1:3000;
  keepalive 64;
}

server {
  listen 80;
  server_name _;

  # Serve built React app directly
  root /path/to/client/dist;
  index index.html;

  location /assets/ {
    expires 1y;
    add_header Cache-Control "public, immutable";
  }

  location / {
    try_files $uri /index.html;
    add_header Cache-Control "no-cache";
  }

  # Compress text responses for LAN clients
  gzip on;
  gzip_comp_level 4;
  gzip_types application/json text/css application/javascript;

  # API proxy
  location /api/ {
    proxy_pass http://api;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
  }
}
```

Optional **micro-cache** for public GET endpoints (1-5 seconds absorbs bursts):

```nginx
proxy_cache_path /tmp/nginx_cache levels=1:2 keys_zone=api_cache:10m max_size=100m inactive=60s;

location /api/public/ {
  proxy_cache api_cache;
  proxy_cache_valid 200 5s;
  proxy_cache_use_stale updating;
  proxy_pass http://api;
}
```

If you set `trustProxy: true` in Fastify, only do it when Nginx/Caddy is actually in front.

---

## 10. Step 9: Frontend (React + Tailwind) tuning

The server is the main constraint, but the frontend decides how many requests hit it.

### 10.1 Use TanStack Query (React Query) or SWR

- Caches responses, dedupes identical requests, revalidates in the background.
- Cuts server load dramatically.

```js
const { data } = useQuery({
  queryKey: ["products", page],
  queryFn: () => api.get(`/products?page=${page}`),
  staleTime: 60_000,        // don't refetch for 60s
  gcTime: 5 * 60_000,
});
```

### 10.2 Prefetch on intent

```js
onMouseEnter={() =>
  queryClient.prefetchQuery({ queryKey: ["product", id], queryFn: () => fetchProduct(id) })
}
```

### 10.3 Debounce and cancel requests

- Debounce search inputs (300 ms).
- Abort stale requests using `AbortController`. React Query does this when keys change.

### 10.4 Code-split routes

```js
const Dashboard = React.lazy(() => import("./pages/Dashboard"));
```

### 10.5 Tailwind

- Tailwind v3+ (JIT) and v4 generate only the classes you use. Check that the production CSS is small (typically under 15 KB gzipped).
- **Don't build class names dynamically** (`` `text-${color}-500` ``). They get purged. Use full class names or a lookup map.

### 10.6 Vite dev proxy (avoids CORS preflight overhead in dev)

```js
// vite.config.js
export default {
  server: {
    proxy: {
      "/api": { target: "http://127.0.0.1:3000", changeOrigin: true },
    },
  },
};
```

Same-origin requests avoid CORS preflight `OPTIONS` calls, which are extra round trips. In production, serve the frontend and API from the same origin (Nginx or `@fastify/static`).

### 10.7 If you must use CORS, cache the preflight

```js
await fastify.register(import("@fastify/cors"), {
  origin: ["http://127.0.0.1:5173"],
  maxAge: 86400,        // browser caches the preflight for 24h
});
```

### 10.8 Images and assets

- Use WebP/AVIF, correct dimensions, `loading="lazy"`.
- Hashed filenames + `Cache-Control: public, max-age=31536000, immutable`.

---

## 11. Step 10: Monitoring and regression checks

1. **Re-run the baseline** (Step 1) after every major change. Keep a simple table:

   | Date | Change | p50 | p99 | req/s |
   |---|---|---|---|---|
   | | baseline | | | |
   | | added indexes | | | |
   | | lean + projection | | | |

2. **Track p95/p99**, not just averages. Tail latency is what users feel.
3. **Watch the system**: CPU, RAM, swap and disk I/O (`htop`, `iostat`, Task Manager / Resource Monitor).
4. **Watch MongoDB**: `mongostat`, `mongotop`, `db.serverStatus()`, and profiler output.
5. **Add a load test to your workflow** (npm script) so regressions are caught early:

   ```json
   {
     "scripts": {
       "bench": "autocannon -c 100 -d 20 http://127.0.0.1:3000/api/products"
     }
   }
   ```

6. Optional: OpenTelemetry + Grafana/Prometheus (can run locally via Docker) for dashboards.

---

## 12. Priority checklist

Work from top to bottom. Measure after each item.

| # | Action | Impact | Effort |
|---|---|---|---|
| 1 | Baseline with autocannon + Clinic | Required | Low |
| 2 | Use `127.0.0.1`, native Mongo/SSD, production mode | High (local) | Low |
| 3 | Add indexes, verify with `explain()` | Very high | Low-Med |
| 4 | `.lean()` + `.select()` projection | High | Low |
| 5 | Fastify response schemas | High | Low |
| 6 | Fix N+1 queries / avoid `populate` on hot paths | High | Medium |
| 7 | Parallelize with `Promise.all` | Medium-High | Low |
| 8 | In-memory LRU / Redis caching | High | Medium |
| 9 | HTTP cache headers + ETag | Medium-High | Low |
| 10 | Pagination (cursor-based) + field limits | Medium-High | Low-Med |
| 11 | PM2 cluster (cores - 1) | Medium-High | Low |
| 12 | Compression (only for LAN/remote clients) | Medium | Low |
| 13 | Aggregated endpoints / fewer round trips | Medium | Medium |
| 14 | React Query caching + same-origin setup | Perceived speed | Low-Med |
| 15 | Nginx/Caddy reverse proxy (optional) | Medium | Medium |
| 16 | Offload heavy work to workers/queues | Situational | Medium |

---

## 13. Complete reference server

A compact example that combines the main ideas. Adapt names and paths to your project.

```js
// src/server.js
import Fastify from "fastify";
import mongoose from "mongoose";
import { LRUCache } from "lru-cache";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === "production";

const fastify = Fastify({
  logger: { level: isProd ? "warn" : "info" },
  keepAliveTimeout: 72_000,
  bodyLimit: 1_000_000,
});

/* ---------- Database ---------- */
await mongoose.connect(process.env.MONGO_URI ?? "mongodb://127.0.0.1:27017/myapp", {
  maxPoolSize: 20,
  minPoolSize: 5,
  serverSelectionTimeoutMS: 5000,
  autoIndex: !isProd,
});

const productSchema = new mongoose.Schema(
  {
    name: String,
    price: Number,
    image: String,
    category: String,
  },
  { timestamps: true }
);
productSchema.index({ category: 1, _id: 1 }); // equality + cursor
const Product = mongoose.model("Product", productSchema);

/* ---------- Plugins ---------- */
await fastify.register(import("@fastify/etag"));

if (process.env.ENABLE_COMPRESSION === "true") {
  await fastify.register(import("@fastify/compress"), {
    global: true,
    threshold: 1024,
    encodings: ["br", "gzip"],
    brotliOptions: { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
  });
}

await fastify.register(import("@fastify/under-pressure"), {
  maxEventLoopDelay: 1000,
  retryAfter: 5,
});

/* ---------- Cache ---------- */
const cache = new LRUCache({ max: 1000, ttl: 30_000 });

/* ---------- Routes ---------- */
const listSchema = {
  querystring: {
    type: "object",
    properties: {
      category: { type: "string" },
      cursor: { type: "string" },
      limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
    },
  },
  response: {
    200: {
      type: "object",
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              _id: { type: "string" },
              name: { type: "string" },
              price: { type: "number" },
              image: { type: "string" },
            },
          },
        },
        nextCursor: { type: ["string", "null"] },
      },
    },
  },
};

fastify.get("/api/products", { schema: listSchema }, async (req, reply) => {
  const { category, cursor, limit } = req.query;
  const key = `products:${category ?? "all"}:${cursor ?? "start"}:${limit}`;

  const hit = cache.get(key);
  if (hit) {
    reply.header("X-Cache", "HIT");
    return hit;
  }

  const filter = {};
  if (category) filter.category = category;
  if (cursor) filter._id = { $gt: cursor };

  const items = await Product.find(filter)
    .sort({ _id: 1 })
    .limit(limit)
    .select("name price image")
    .lean();

  const result = {
    items,
    nextCursor: items.length === limit ? String(items[items.length - 1]._id) : null,
  };

  cache.set(key, result);
  reply.header("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
  reply.header("X-Cache", "MISS");
  return result;
});

fastify.get("/health", async () => ({ ok: true }));

/* ---------- Static React build (optional) ---------- */
if (isProd) {
  await fastify.register(import("@fastify/static"), {
    root: path.join(__dirname, "../client/dist"),
    maxAge: "1y",
    immutable: true,
  });
}

/* ---------- Start ---------- */
const port = Number(process.env.PORT ?? 3000);
await fastify.listen({ port, host: process.env.HOST ?? "127.0.0.1" });
```

Run it:

```bash
NODE_ENV=production node src/server.js
# or with PM2
pm2 start ecosystem.config.cjs
```

---

## 14. Common mistakes

- **Optimizing before measuring.** Always benchmark first.
- **Benchmarking in dev mode** (nodemon, debug logs, `pino-pretty`) and drawing the wrong conclusions.
- **Using `localhost` and getting IPv6/IPv4 fallback delays** (use `127.0.0.1`).
- **Running MongoDB in Docker on Windows/macOS with bind mounts**, which gives slow disk I/O.
- **Missing indexes** on filter/sort fields, leading to `COLLSCAN`.
- **No `.lean()`** on read-only queries.
- **Returning whole documents** with unused fields.
- **No response schema** in Fastify, so slower `JSON.stringify` and larger responses.
- **`skip()` pagination** on large collections.
- **Looping with `await` inside** (N+1 queries).
- **Enabling max-quality Brotli** on dynamic responses, which burns CPU.
- **Compressing for `localhost` clients**, which costs CPU for no benefit.
- **Starting too many Node workers** on a machine that also runs MongoDB and Redis.
- **Blocking the event loop** with sync APIs or heavy computation.
- **Querying the DB for the user on every authenticated request.**
- **Caching without invalidation**, which serves stale or wrong data.
- **Dynamic Tailwind class names** that get purged in production.

---

### Quick start order (TL;DR)

1. Benchmark with `autocannon`.
2. Switch to `127.0.0.1`, native MongoDB, `NODE_ENV=production`.
3. Add indexes and check with `explain()`.
4. Add `.lean()` and `.select()` everywhere on reads.
5. Add Fastify response schemas.
6. Add LRU/Redis caching and HTTP cache headers.
7. Paginate everything and reduce fields.
8. Run PM2 cluster with cores - 1.
9. Enable compression only for LAN/remote clients.
10. Re-benchmark and compare with the baseline.
