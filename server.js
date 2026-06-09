import express from "express";
import cors from "cors";
import { createServer } from "http";
import { WebSocketServer } from "ws";
import Redis from "ioredis";
import rateLimit from "express-rate-limit";

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });
const redis = new Redis({
  host: process.env.REDIS_HOST || "localhost",
  port: process.env.REDIS_PORT || 6379
});

app.use(cors({ origin: ["http://localhost:5173"] }));
app.use(express.json());

// якщо бекенд працює за проксі (Docker, nginx, Cloudflare Tunnel)
app.set("trust proxy", 1);

// Rate limit
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false
});
app.use("/api/push-result", apiLimiter);

app.use("/api", (req, res, next) => {
  const token = req.query.token || req.headers["authorization"];
  if (token !== process.env.WS_TOKEN) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
});

const TTL_SECONDS = 4 * 60 * 60; // 4 години
const IDLE_TIMEOUT_MS = 60 * 1000; // 1 хвилина

// Map для відслідження часу останнього оновлення кожного workflow
const workflowLastUpdate = new Map();

// функція для перевірки idle workflows
const checkIdleWorkflows = async () => {
  const now = Date.now();
  const keys = await redis.keys("workflow:*");

  for (const key of keys) {
    const id = key.replace("workflow:", "");
    const lastUpdate = workflowLastUpdate.get(id);
    const completed = await redis.get(`workflow_completed:${id}`);
    const idle = await redis.get(`workflow_idle:${id}`);

    if (!completed && !idle && lastUpdate && now - lastUpdate > IDLE_TIMEOUT_MS) {
      await redis.set(`workflow_idle:${id}`, "true", "EX", TTL_SECONDS);

      wss.clients.forEach(client => {
        if (client.readyState === 1) {
          client.send(JSON.stringify({ workflow_id: id, idle: true }));
        }
      });

      console.log(`Workflow ${id} marked as idle`);
    }
  }
};

setInterval(checkIdleWorkflows, 30 * 1000);

// список workflow
app.get("/api/workflows", async (req, res) => {
  const keys = await redis.keys("workflow:*");

  const workflows = await Promise.all(
    keys.map(async k => {
      const id = k.replace("workflow:", "");
      const ts = await redis.get(`workflow_created:${id}`);
      const name = await redis.get(`workflow_name:${id}`);
      const fePrId = await redis.get(`workflow_fe_pr_id:${id}`);
      return { id, ts: ts ? parseInt(ts) : 0, name, fePrId };
    })
  );

  workflows.sort((a, b) => b.ts - a.ts);
  res.json(workflows.map(w => {
    const item = { workflow_id: w.id, workflow_name: w.name };
    if (w.fePrId) {
      item.fe_pr_id = w.fePrId;
    }
    return item;
  }));
});

// деталі конкретного workflow
app.get("/api/workflows/:id", async (req, res) => {
  const { id } = req.params;

  const exists = await redis.exists(`workflow:${id}`);
  if (!exists) {
    return res.status(404).json({ error: "Workflow not found or expired" });
  }

  const results = await redis.lrange(`workflow:${id}`, 0, -1);
  const tests = results.map(r => JSON.parse(r));

  const completed = await redis.get(`workflow_completed:${id}`);
  const idle = await redis.get(`workflow_idle:${id}`);
  const name = await redis.get(`workflow_name:${id}`);
  const fePrId = await redis.get(`workflow_fe_pr_id:${id}`);

  const wf = {
    workflow_id: id,
    workflow_name: name,
    tests,
    completed: !!completed,
    idle: !!idle
  };

  if (fePrId) {
    wf.fe_pr_id = fePrId;
  }

  res.json(wf);
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// результати для конкретного workflow
app.get("/api/results/:id", async (req, res) => {
  const { id } = req.params;

  const exists = await redis.exists(`workflow:${id}`);
  if (!exists) {
    return res.status(404).json({ error: "Workflow not found or expired" });
  }

  const results = await redis.lrange(`workflow:${id}`, 0, -1);
  const parsed = results.map(r => JSON.parse(r));

  const completed = await redis.get(`workflow_completed:${id}`);
  const idle = await redis.get(`workflow_idle:${id}`);
  const name = await redis.get(`workflow_name:${id}`);
  const fePrId = await redis.get(`workflow_fe_pr_id:${id}`);

  if (completed) {
    const completedItem = { workflow_id: id, workflow_name: name, completed: true };
    if (fePrId) {
      completedItem.fe_pr_id = fePrId;
    }
    parsed.push(completedItem);
  }

  if (idle) {
    const idleItem = { workflow_id: id, workflow_name: name, idle: true };
    if (fePrId) {
      idleItem.fe_pr_id = fePrId;
    }
    parsed.push(idleItem);
  }

  res.json(parsed);
});

// прийом результатів
app.post("/api/push-result", async (req, res) => {
  const result = req.body;

  if (!result.workflow_id) {
    return res.status(400).json({ error: "workflow_id is required" });
  }
  if (!result.workflow_name) {
    result.workflow_name = "Unknown";
  }

  const exists = await redis.exists(`workflow:${result.workflow_id}`);

  if (!exists) {
    await redis.set(`workflow_created:${result.workflow_id}`, Date.now(), "EX", TTL_SECONDS);
    await redis.set(`workflow_name:${result.workflow_id}`, result.workflow_name, "EX", TTL_SECONDS);
    
    // Збережи fe_pr_id якщо є
    if (result.fe_pr_id) {
      await redis.set(`workflow_fe_pr_id:${result.workflow_id}`, result.fe_pr_id, "EX", TTL_SECONDS);
    }
  }

  workflowLastUpdate.set(result.workflow_id, Date.now());

  if (result.completed || result.test_id) {
    await redis.del(`workflow_idle:${result.workflow_id}`);

    wss.clients.forEach(client => {
      if (client.readyState === 1) {
        client.send(JSON.stringify({ workflow_id: result.workflow_id, workflow_name: result.workflow_name, idle: false }));
      }
    });
  }

  if (result.completed) {
    await redis.set(`workflow_completed:${result.workflow_id}`, "true", "EX", TTL_SECONDS);

    const completedMsg = { workflow_id: result.workflow_id, workflow_name: result.workflow_name, completed: true };
    const fePrId = await redis.get(`workflow_fe_pr_id:${result.workflow_id}`);
    if (fePrId) {
      completedMsg.fe_pr_id = fePrId;
    }

    wss.clients.forEach(client => {
      if (client.readyState === 1) {
        client.send(JSON.stringify(completedMsg));
      }
    });

    return res.sendStatus(200);
  }

  const currentResults = await redis.lrange(`workflow:${result.workflow_id}`, 0, -1);
  let isRerun = false;

  for (const r of currentResults) {
    const parsed = JSON.parse(r);
    if (parsed.test_id === result.test_id) {
      await redis.lrem(`workflow:${result.workflow_id}`, 1, r);
      if (parsed.rerun || true) {
        isRerun = true;
      }
      break;
    }
  }

  const finalResult = { 
    ...result, 
    rerun: isRerun || !!result.rerun 
  };

  await redis.lpush(`workflow:${result.workflow_id}`, JSON.stringify(finalResult));
  await redis.expire(`workflow:${result.workflow_id}`, TTL_SECONDS);

  wss.clients.forEach(client => {
    if (client.readyState === 1) {
      client.send(JSON.stringify(finalResult));
    }
  });

  if (!exists) {
    const newWorkflowMsg = { newWorkflow: result.workflow_id, workflow_name: result.workflow_name };
    if (result.fe_pr_id) {
      newWorkflowMsg.fe_pr_id = result.fe_pr_id;
    }
    
    wss.clients.forEach(client => {
      if (client.readyState === 1) {
        client.send(JSON.stringify(newWorkflowMsg));
      }
    });
  }

  res.sendStatus(200);
});

// WebSocket з авторизацією
wss.on("connection", (ws, req) => {
  const params = new URLSearchParams(req.url.replace("/?", ""));
  const token = params.get("token");

  if (token !== process.env.WS_TOKEN) {
    ws.close(1008, "Unauthorized");
    return;
  }

  console.log("WS client connected");
});

// старт сервера
server.listen(3000, () => {
  console.log("REST API + WS running on http://localhost:3000");
});