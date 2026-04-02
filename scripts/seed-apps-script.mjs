import fs from "node:fs/promises";
import path from "node:path";

const webAppUrl = process.env.APPS_SCRIPT_WEB_APP_URL;
const secret = process.env.APPS_SCRIPT_SHARED_SECRET;

if (!webAppUrl || !secret) {
  throw new Error("Missing APPS_SCRIPT_WEB_APP_URL or APPS_SCRIPT_SHARED_SECRET.");
}

async function readJson(relativePath) {
  const filePath = path.join(process.cwd(), relativePath);
  return JSON.parse(await fs.readFile(filePath, "utf8"));
}

async function callAppsScript(action, payload = {}) {
  const response = await fetch(webAppUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      secret,
      action,
      payload,
    }),
  });

  const body = await response.json();
  if (!response.ok || !body.ok) {
    throw new Error(body?.error?.message || `Apps Script action failed: ${action}`);
  }

  return body.data;
}

function stampRecord(record) {
  const now = new Date().toISOString();
  return {
    ...record,
    updatedAtIso: now,
  };
}

async function main() {
  const users = await readJson("seed-data/users.json");
  const tasks = await readJson("seed-data/tasks.json");

  console.log("Ensuring sheet schema...");
  await callAppsScript("ensureSchema");

  console.log(`Seeding ${users.length} users...`);
  for (const user of users) {
    await callAppsScript("appendUser", { user: stampRecord(user) });
  }

  console.log(`Seeding ${tasks.length} tasks...`);
  for (const task of tasks) {
    await callAppsScript("appendTask", { task: stampRecord(task) });
  }

  console.log("Seed complete.");
}

await main();
