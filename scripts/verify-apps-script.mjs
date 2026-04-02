const webAppUrl = process.env.APPS_SCRIPT_WEB_APP_URL;
const secret = process.env.APPS_SCRIPT_SHARED_SECRET;

if (!webAppUrl || !secret) {
  throw new Error("Missing APPS_SCRIPT_WEB_APP_URL or APPS_SCRIPT_SHARED_SECRET.");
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

async function main() {
  const health = await callAppsScript("health");
  const users = await callAppsScript("readUsers");
  const tasks = await callAppsScript("readTasks");
  const activity = await callAppsScript("readActivity");

  console.log("Apps Script health:", JSON.stringify(health, null, 2));
  console.log(`Users rows: ${users.rows.length}`);
  console.log(`Tasks rows: ${tasks.rows.length}`);
  console.log(`Activity rows: ${activity.rows.length}`);
}

await main();
