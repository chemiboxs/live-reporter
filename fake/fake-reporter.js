import fetch from "node-fetch";
import "dotenv/config";

const WS_TOKEN = process.env.WS_TOKEN;
const SERVER_URL = process.env.SERVER_URL;
const MAX_RETRIES = 3;

const statuses = ["passed", "failed", "skipped", "broken"];
const WORKFLOW_NAMES = ["Manual", "FE PR", "Full regression", "Smoke", "SSR", "Healthcheck", "Wrapper"];

let totalSent = 0;
let totalFailed = 0;

function randomWorkflowName() {
  return WORKFLOW_NAMES[Math.floor(Math.random() * WORKFLOW_NAMES.length)];
}

function generateWorkflows() {
  const now = Date.now();
  return Array.from({ length: 5 }, (_, i) => `${now + i}`);
}

const workflows = generateWorkflows();

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateFePrId() {
  return String(randomInt(10000, 99999));
}

function shouldIncludeFePrId(workflow_name) {
  if (workflow_name === "FE PR") return true;
  if (workflow_name === "Manual") return Math.random() < 0.5;
  return false;
}

function generateTest(workflow_id, workflow_name, fe_pr_id, forcedStatus = null) {
  const test_id = `C${randomInt(1000, 99999)}`;
  const status = forcedStatus || statuses[randomInt(0, statuses.length - 1)];
  const duration = randomInt(50, 500);

  function randomErrorText() {
    const base = [
      "AssertionError: expected true got false",
      "TypeError: undefined is not a function",
      "ReferenceError: x is not defined",
      "TimeoutError: operation took too long",
      "ValidationError: input does not match schema",
    ];
    const msg = base[Math.floor(Math.random() * base.length)];
    const repeat = Math.floor(Math.random() * 10) + 1;
    return Array(repeat).fill(msg).join(" | ");
  }

  const error = (status === "failed" || status === "broken") ? randomErrorText() : null;

  const result = {
    workflow_id,
    workflow_name,
    test_id,
    status,
    error,
    duration,
  };

  if (fe_pr_id) {
    result.fe_pr_id = fe_pr_id;
  }

  return result;
}

async function sendWithRetry(url, body, attempt = 1) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: WS_TOKEN,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
    }

    totalSent++;
    return true;
  } catch (err) {
    totalFailed++;
    if (attempt < MAX_RETRIES) {
      console.log(`  Retry ${attempt}/${MAX_RETRIES} after error: ${err.message}`);
      await new Promise((r) => setTimeout(r, 2000 * attempt));
      return sendWithRetry(url, body, attempt + 1);
    }
    console.error(`  Failed after ${MAX_RETRIES} attempts: ${err.message}`);
    return false;
  }
}

async function sendResult(result) {
  const ok = await sendWithRetry(`${SERVER_URL}/api/push-result`, result);
  if (ok) console.log("Sent:", result);
}

async function sendCompleted(workflow_id, workflow_name, fe_pr_id) {
  const payload = { workflow_id, workflow_name, completed: true };

  if (fe_pr_id) {
    payload.fe_pr_id = fe_pr_id;
  }

  const ok = await sendWithRetry(`${SERVER_URL}/api/push-result`, payload);
  if (ok) console.log(`Workflow ${workflow_id} (${workflow_name}) completed!`);
}

async function main() {
  console.log(`Starting fake reporter — ${workflows.length} workflows, ${MAX_RETRIES} max retries\n`);

  for (const wf of workflows) {
    const workflow_name = randomWorkflowName();

    const shouldHaveFePrId = shouldIncludeFePrId(workflow_name);
    const fe_pr_id = shouldHaveFePrId ? generateFePrId() : null;

    const count = randomInt(5, 15);
    console.log(`Generating ${count} tests for ${wf} (${workflow_name})${fe_pr_id ? ` [FE PR: ${fe_pr_id}]` : ""}...`);

    const forceSameStatus = Math.random() < 0.3;
    const forcedStatus = forceSameStatus ? statuses[randomInt(0, statuses.length - 1)] : null;

    if (forceSameStatus) {
      console.log(`  All tests will have status "${forcedStatus}"`);
    }

    const results = [];

    for (let i = 0; i < count; i++) {
      const result = generateTest(wf, workflow_name, fe_pr_id, forcedStatus);
      results.push(result);
      await sendResult(result);
      await new Promise((r) => setTimeout(r, 1000));
    }

    for (const r of results) {
      if (r.status === "failed" || r.status === "broken") {
        const rerunStatus = Math.random() < 0.5 ? r.status : "passed";
        const rerun = {
          ...r,
          status: rerunStatus,
          error: (rerunStatus === "failed" || rerunStatus === "broken") ? r.error : null,
        };
        console.log(`  Rerun ${r.test_id} -> ${rerun.status}`);
        await sendResult(rerun);
        await new Promise((r) => setTimeout(r, 1000));
      }
    }

    await sendCompleted(wf, workflow_name, fe_pr_id);
  }

  console.log(`\nDone — ${totalSent} sent, ${totalFailed} failed`);
}

main();
