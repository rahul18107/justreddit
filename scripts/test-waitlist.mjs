import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import test from "node:test";

// Exercises the production API with an isolated fake Supabase Data API.
// It never connects to a real project or writes real signup data.
test("waitlist API", { timeout: 45000 }, async (t) => {
  const rows = new Map();
  let failWrites = false;
  let writes = 0;
  const database = createServer(async (request, response) => {
    try {
      assert.equal(request.method, "POST");
      assert.equal(new URL(request.url, "http://localhost").pathname, "/rest/v1/waitlist_entries");
      assert.equal(request.headers.apikey, "sb_secret_test_waitlist_server_key");
      assert.match(request.headers.prefer, /resolution=ignore-duplicates/);
      let body = "";
      for await (const chunk of request) body += chunk;
      const entry = JSON.parse(body);
      writes++;
      if (failWrites) {
        response.writeHead(400, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ code: "TEST_DB_ERROR", message: "Private provider details" }));
        return;
      }
      const key = `${entry.email}:${entry.role}`;
      if (!rows.has(key)) rows.set(key, entry);
      response.writeHead(201);
      response.end();
    } catch (error) {
      response.writeHead(500);
      response.end();
      t.assert.fail(error.message);
    }
  });
  database.listen(0, "127.0.0.1");
  await once(database, "listening");
  t.after(() => database.close());

  const portFinder = createServer();
  portFinder.listen(0, "127.0.0.1");
  await once(portFinder, "listening");
  const port = portFinder.address().port;
  await new Promise(resolve => portFinder.close(resolve));
  const origin = `http://localhost:${port}`;
  let output = "";
  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", String(port)], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    env: {
      ...process.env,
      SUPABASE_URL: `http://127.0.0.1:${database.address().port}`,
      SUPABASE_SECRET_KEY: "sb_secret_test_waitlist_server_key",
      GOOGLE_AUTH_ENABLED: "false",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => app.kill());
  app.stdout.on("data", chunk => { output += chunk; });
  app.stderr.on("data", chunk => { output += chunk; });
  const readyDeadline = Date.now() + 20000;
  while (!output.includes("Ready")) {
    if (app.exitCode !== null || Date.now() > readyDeadline) throw new Error(`Server didn't start: ${output}`);
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  const signup = (body, options = {}) => fetch(`${origin}/api/waitlist`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin, ...options.headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

  await t.test("rejects invalid data before writing", async () => {
    for (const body of ["{", null, { email: "bad", role: "brand" }, { email: "test@example.com", role: "admin" }]) {
      assert.equal((await signup(body)).status, 400);
    }
    assert.equal((await signup("x".repeat(2049))).status, 413);
    assert.equal((await signup({}, { headers: { Origin: "https://other.example" } })).status, 403);
    assert.equal((await signup({}, { headers: { "Content-Type": "text/plain" } })).status, 415);
    assert.equal(writes, 0);
  });
  await t.test("normalizes email and handles repeat signups", async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await signup({ email: "  Person@Example.com  ", role: "brand" });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { success: true });
    }
    assert.equal(rows.size, 1);
    assert.deepEqual(rows.get("person@example.com:brand"), { email: "person@example.com", role: "brand", source: "email" });
    assert.equal((await signup({ email: "person@example.com", role: "creator" })).status, 200);
    assert.equal(rows.size, 2);
  });
  await t.test("discards honeypot submissions", async () => {
    const before = writes;
    assert.equal((await signup({ email: "bot@example.com", role: "brand", website: "spam" })).status, 200);
    assert.equal(writes, before);
  });
  await t.test("reports failed database writes without exposing provider details", async () => {
    failWrites = true;
    const response = await signup({ email: "failed@example.com", role: "creator" });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error, "We couldn't save your signup. Please try again shortly.");
    assert.equal(rows.has("failed@example.com:creator"), false);
    failWrites = false;
  });
  await t.test("doesn't expose the waitlist or enable Google before setup", async () => {
    assert.equal((await fetch(`${origin}/api/waitlist`)).status, 405);
    const response = await fetch(`${origin}/auth/google`, {
      method: "POST", headers: { "Content-Type": "application/json", Origin: origin }, body: JSON.stringify({ role: "brand" }),
    });
    assert.equal(response.status, 503);
    const callback = await fetch(`${origin}/auth/callback?error=access_denied`, { redirect: "manual" });
    assert.equal(callback.status, 307);
    assert.equal(callback.headers.get("location"), `${origin}/?waitlist=google-error#waitlist`);
    assert.match(callback.headers.get("cache-control"), /no-store/);
  });
});
