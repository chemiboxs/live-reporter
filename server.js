import express from "express";
import cors from "cors";
import { createServer } from "http";
import { WebSocketServer } from "ws";
import Redis from "ioredis";
import rateLimit from "express-rate-limit";

const ts = () => new Date().toISOString();

const KEY = {
  WORKFLOW: "workflow",
  CREATED: "workflow_created",
  NAME: "workflow_name",
  FE_PR_ID: "workflow_fe_pr_id",
  COMPLETED: "workflow_completed",
  IDLE: "workflow_idle",
};

const TTL_SECONDS = 4 * 60 * 60;
const IDLE_TIMEOUT_MS = 60 * 1000;

const startTime = Date.now();
const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, maxPayload: 100 * 1024 });
const redis = new Redis({
  host: process.env.REDIS_HOST || "localhost",
  port: process.env.REDIS_PORT || 6379,
  lazyConnect: true,
  maxRetriesPerRequest: null,
});

redis.on("error", (err) => {
  serverLog("error", "Redis error:", err.message);
});

redis.on("connect", async () => {
  serverLog("info", "Redis connected");
  try {
    await redis.config("SET", "maxmemory", "1gb");
    await redis.config("SET", "maxmemory-policy", "allkeys-lru");
  } catch (err) {
    serverLog("warn", "Could not set Redis maxmemory:", err.message);
  }
});

redis.connect().catch((err) => {
  serverLog("error", "Redis connection failed:", err.message);
});

function safeJsonParse(str) {
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

function withOptionalFePrId(obj, fePrId) {
  if (fePrId) obj.fe_pr_id = fePrId;
  return obj;
}

function broadcast(data) {
  const msg = typeof data === "string" ? data : JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      try {
        client.send(msg);
      } catch (err) {
        console.error(`[${ts()}] WS send error:`, err.message);
      }
    }
  });
}

function serverLog(level, ...args) {
  const msg = args.join(" ");
  const timestamp = ts();
  const fn = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
  fn(`[${timestamp}] ${msg}`);
  try { broadcast({ type: "log", level, text: msg, ts: timestamp }); } catch {}
}

const VALID_STATUSES = ["passed", "failed", "broken", "skipped", "pending"];

const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

function log(req, res, next) {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    const label = duration > 1000 ? ` SLOW` : "";
    serverLog("info", `${req.method} ${req.originalUrl} ${res.statusCode} (${duration}ms)${label}`);
  });
  next();
}

app.use(cors({
  origin: "http://localhost:5173",
  allowedHeaders: ["Content-Type", "Authorization"],
}));

app.use(express.json({ limit: "100kb" }));
app.use(log);

const activeSenders = new Map();
const MAX_ACTIVE_SENDERS = 300;
const SENDER_WINDOW_MS = 3 * 60 * 1000;

setInterval(() => {
  const now = Date.now();
  for (const [ip, ts] of activeSenders) {
    if (now - ts > SENDER_WINDOW_MS) activeSenders.delete(ip);
  }
}, 30 * 1000);

app.use("/api/push-result", (req, res, next) => {
  const ip = req.ip;
  const now = Date.now();

  if (activeSenders.has(ip)) {
    activeSenders.set(ip, now);
    return next();
  }

  if (activeSenders.size >= MAX_ACTIVE_SENDERS) {
    serverLog("warn", `Active sender limit hit (${MAX_ACTIVE_SENDERS}), rejecting ${ip}`);
    return res.status(429).json({ error: "Too many concurrent senders" });
  }

  activeSenders.set(ip, now);
  next();
});

const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 1000,
  keyGenerator: () => "__global__",
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/push-result", globalLimiter);

const senderLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  keyGenerator: (req) => req.ip,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    serverLog("warn", `Sender rate limit hit for ${req.ip}`);
    res.status(429).json({ error: "Too many requests from this sender" });
  },
});
app.use("/api/push-result", senderLimiter);

app.use("/api", (req, res, next) => {
  const token = req.query.token || req.headers["authorization"];
  if (token !== process.env.WS_TOKEN) {
    serverLog("warn", `Auth failed for ${req.method} ${req.originalUrl} from ${req.ip}`);
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
});

const workflowLastUpdate = new Map();

const scanKeys = async (pattern) => {
  const keys = [];
  let cursor = '0';
  do {
    const [next, batch] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 500);
    cursor = next;
    keys.push(...batch);
  } while (cursor !== '0');
  return keys;
};

const checkIdleWorkflows = async () => {
  try {
    const now = Date.now();
    const keys = await scanKeys(`${KEY.WORKFLOW}:*`);

    for (const key of keys) {
      const id = key.replace(`${KEY.WORKFLOW}:`, "");
      const lastUpdate = workflowLastUpdate.get(id);
      const completed = await redis.get(`${KEY.COMPLETED}:${id}`);
      const idle = await redis.get(`${KEY.IDLE}:${id}`);

      if (!completed && !idle && lastUpdate && now - lastUpdate > IDLE_TIMEOUT_MS) {
        await redis.set(`${KEY.IDLE}:${id}`, "true", "EX", TTL_SECONDS);
        broadcast({ workflow_id: id, idle: true });
        serverLog("info", `Workflow ${id} marked as idle`);
      }
    }
  } catch (err) {
    serverLog("error", "Idle check error:", err.message);
  }
};

setInterval(checkIdleWorkflows, 30 * 1000);

app.get("/api/workflows", asyncHandler(async (req, res) => {
  const keys = await scanKeys(`${KEY.WORKFLOW}:*`);

  const workflows = await Promise.all(
    keys.map(async (k) => {
      const id = k.replace(`${KEY.WORKFLOW}:`, "");
      const createdTs = await redis.get(`${KEY.CREATED}:${id}`);
      const name = await redis.get(`${KEY.NAME}:${id}`);
      const fePrId = await redis.get(`${KEY.FE_PR_ID}:${id}`);
      return { id, ts: createdTs ? parseInt(createdTs) : 0, name, fePrId };
    })
  );

  workflows.sort((a, b) => b.ts - a.ts);
  res.json(workflows.map((w) => withOptionalFePrId({ workflow_id: w.id, workflow_name: w.name }, w.fePrId)));
}));

app.get("/api/workflows/:id", asyncHandler(async (req, res) => {
  const { id } = req.params;

  const exists = await redis.exists(`${KEY.WORKFLOW}:${id}`);
  if (!exists) {
    return res.status(404).json({ error: "Workflow not found or expired" });
  }

  const [results, completed, idle, name, fePrId] = await Promise.all([
    redis.lrange(`${KEY.WORKFLOW}:${id}`, 0, -1),
    redis.get(`${KEY.COMPLETED}:${id}`),
    redis.get(`${KEY.IDLE}:${id}`),
    redis.get(`${KEY.NAME}:${id}`),
    redis.get(`${KEY.FE_PR_ID}:${id}`),
  ]);

  const tests = results.map(safeJsonParse).filter(Boolean);

  res.json(withOptionalFePrId({
    workflow_id: id,
    workflow_name: name,
    tests,
    completed: !!completed,
    idle: !!idle,
  }, fePrId));
}));

app.get("/health", async (req, res) => {
  let redisOk = false;
  try {
    await redis.ping();
    redisOk = true;
  } catch {}
  res.json({
    status: "ok",
    uptime: Math.floor((Date.now() - startTime) / 1000),
    redis: redisOk ? "connected" : "disconnected",
    wsClients: wss.clients.size,
  });
});

app.get("/api/results/:id", asyncHandler(async (req, res) => {
  const { id } = req.params;

  const exists = await redis.exists(`${KEY.WORKFLOW}:${id}`);
  if (!exists) {
    return res.status(404).json({ error: "Workflow not found or expired" });
  }

  const [results, completed, idle, name, fePrId] = await Promise.all([
    redis.lrange(`${KEY.WORKFLOW}:${id}`, 0, -1),
    redis.get(`${KEY.COMPLETED}:${id}`),
    redis.get(`${KEY.IDLE}:${id}`),
    redis.get(`${KEY.NAME}:${id}`),
    redis.get(`${KEY.FE_PR_ID}:${id}`),
  ]);

  const parsed = results.map(safeJsonParse).filter(Boolean);

  if (completed) {
    parsed.push(withOptionalFePrId({ workflow_id: id, workflow_name: name, completed: true }, fePrId));
  }

  if (idle) {
    parsed.push(withOptionalFePrId({ workflow_id: id, workflow_name: name, idle: true }, fePrId));
  }

  res.json(parsed);
}));

app.post("/api/push-result", asyncHandler(async (req, res) => {
  const result = req.body;

  if (!result || typeof result !== "object" || Array.isArray(result)) {
    return res.status(400).json({ error: "Request body must be a JSON object" });
  }

  const { workflow_id, workflow_name, fe_pr_id, completed, test_id, status } = result;

  if (!workflow_id) {
    return res.status(400).json({ error: "workflow_id is required" });
  }

  if (completed) {
    if (test_id) {
      return res.status(400).json({ error: "Completion payload must not include test_id" });
    }
  } else {
    if (!test_id) {
      return res.status(400).json({ error: "test_id is required for non-completion payloads" });
    }
    if (!status || !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${VALID_STATUSES.join(", ")}` });
    }
  }

  if (!workflow_name) {
    result.workflow_name = "Unknown";
  }

  const exists = await redis.exists(`${KEY.WORKFLOW}:${workflow_id}`);

  if (!exists) {
    await redis.set(`${KEY.CREATED}:${workflow_id}`, Date.now(), "EX", TTL_SECONDS);
    await redis.set(`${KEY.NAME}:${workflow_id}`, result.workflow_name, "EX", TTL_SECONDS);

    if (fe_pr_id) {
      await redis.set(`${KEY.FE_PR_ID}:${workflow_id}`, fe_pr_id, "EX", TTL_SECONDS);
    }
  }

  workflowLastUpdate.set(workflow_id, Date.now());

  if (completed || test_id) {
    await redis.del(`${KEY.IDLE}:${workflow_id}`);
    broadcast({ workflow_id, workflow_name: result.workflow_name, idle: false });
  }

  if (completed) {
    await redis.set(`${KEY.COMPLETED}:${workflow_id}`, "true", "EX", TTL_SECONDS);

    const storedFePrId = await redis.get(`${KEY.FE_PR_ID}:${workflow_id}`);
    broadcast(withOptionalFePrId(
      { workflow_id, workflow_name: result.workflow_name, completed: true },
      storedFePrId
    ));

    serverLog("info", `Completed ${workflow_id} (${result.workflow_name})`);
    return res.sendStatus(200);
  }

  const currentResults = await redis.lrange(`${KEY.WORKFLOW}:${workflow_id}`, 0, -1);
  let isRerun = false;

  for (const r of currentResults) {
    const parsed = safeJsonParse(r);
    if (parsed && parsed.test_id === test_id) {
      await redis.lrem(`${KEY.WORKFLOW}:${workflow_id}`, 1, r);
      isRerun = true;
      break;
    }
  }

  const finalResult = {
    ...result,
    rerun: isRerun || !!result.rerun,
  };

  await redis.lpush(`${KEY.WORKFLOW}:${workflow_id}`, JSON.stringify(finalResult));
  await redis.expire(`${KEY.WORKFLOW}:${workflow_id}`, TTL_SECONDS);

  broadcast(finalResult);

  const action = isRerun ? "rerun" : !exists ? "new" : "update";
  serverLog("info", `${action} test ${test_id} => ${result.status} in ${workflow_id} (${result.workflow_name})`);

  if (!exists) {
    broadcast(withOptionalFePrId(
      { newWorkflow: workflow_id, workflow_name: result.workflow_name },
      fe_pr_id
    ));
  }

  res.sendStatus(200);
}));

wss.on("connection", (ws, req) => {
  const token = new URLSearchParams(req.url.replace("/?", "")).get("token");

  if (token !== process.env.WS_TOKEN) {
    serverLog("warn", `WS auth failed from ${req.socket.remoteAddress}`);
    ws.close(1008, "Unauthorized");
    return;
  }

  const clientIp = req.socket.remoteAddress;
  serverLog("info", `WS client connected (${wss.clients.size} total)`);

  ws.on("close", () => {
    serverLog("info", `WS client disconnected (${wss.clients.size} remaining)`);
  });
});

app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use((err, req, res, _next) => {
  serverLog("error", "Unhandled error:", err.message || err);
  res.status(500).json({ error: "Internal server error" });
});

server.on("error", (err) => {
  serverLog("error", "Server error:", err.message);
});

server.listen(3000, () => {
  const hasWsToken = !!process.env.WS_TOKEN;
  const redisHost = process.env.REDIS_HOST || "localhost";
  serverLog("info", `Server started on http://localhost:3000 (redis: ${redisHost}, auth: ${hasWsToken ? "yes" : "no"})`);
});
