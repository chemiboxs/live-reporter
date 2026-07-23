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

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });
const redis = new Redis({
  host: process.env.REDIS_HOST || "localhost",
  port: process.env.REDIS_PORT || 6379,
  lazyConnect: true,
  maxRetriesPerRequest: null,
});

redis.on("error", (err) => {
  console.error(`[${ts()}] Redis error:`, err.message);
});

redis.connect().catch((err) => {
  console.error(`[${ts()}] Redis connection failed:`, err.message);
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

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function log(req, _res, next) {
  console.log(`[${ts()}] ${req.method} ${req.originalUrl}`);
  next();
}

app.use(cors({
  origin: "http://localhost:5173",
  allowedHeaders: ["Content-Type", "Authorization"],
}));

app.use(express.json());
app.use(log);

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/push-result", apiLimiter);

app.use("/api", (req, res, next) => {
  const token = req.query.token || req.headers["authorization"];
  if (token !== process.env.WS_TOKEN) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
});

const workflowLastUpdate = new Map();

const checkIdleWorkflows = async () => {
  try {
    const now = Date.now();
    const keys = await redis.keys(`${KEY.WORKFLOW}:*`);

    for (const key of keys) {
      const id = key.replace(`${KEY.WORKFLOW}:`, "");
      const lastUpdate = workflowLastUpdate.get(id);
      const completed = await redis.get(`${KEY.COMPLETED}:${id}`);
      const idle = await redis.get(`${KEY.IDLE}:${id}`);

      if (!completed && !idle && lastUpdate && now - lastUpdate > IDLE_TIMEOUT_MS) {
        await redis.set(`${KEY.IDLE}:${id}`, "true", "EX", TTL_SECONDS);
        broadcast({ workflow_id: id, idle: true });
        console.log(`[${ts()}] Workflow ${id} marked as idle`);
      }
    }
  } catch (err) {
    console.error(`[${ts()}] Idle check error:`, err.message);
  }
};

setInterval(checkIdleWorkflows, 30 * 1000);

app.get("/api/workflows", asyncHandler(async (req, res) => {
  const keys = await redis.keys(`${KEY.WORKFLOW}:*`);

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

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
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
  const { workflow_id, workflow_name, fe_pr_id, completed, test_id } = result;

  if (!workflow_id) {
    return res.status(400).json({ error: "workflow_id is required" });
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
    ws.close(1008, "Unauthorized");
    return;
  }

  console.log(`[${ts()}] WS client connected`);
});

app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use((err, req, res, _next) => {
  console.error(`[${ts()}] Unhandled error:`, err.message || err);
  res.status(500).json({ error: "Internal server error" });
});

server.on("error", (err) => {
  console.error(`[${ts()}] Server error:`, err.message);
});

server.listen(3000, () => {
  console.log(`[${ts()}] REST API + WS running on http://localhost:3000`);
});
