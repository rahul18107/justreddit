// Read-only inspection: never submits a Reddit run or prints credentials.
const endpoints = ["/free/reddit/search", "/free/reddit/subreddit-posts", "/free/reddit/post", "/free/reddit/comments"];
for (const endpoint of endpoints) {
  if (!process.env.MONID_API_KEY) throw new Error("Set MONID_API_KEY in .env first.");
  const response = await fetch("https://api.monid.ai/v1/inspect", {
    method: "POST", headers: { Authorization: `Bearer ${process.env.MONID_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ provider: "sft", endpoint }), signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Inspection failed: ${endpoint} HTTP ${response.status}`);
  console.log(JSON.stringify({ endpoint, contract: await response.json() }));
}
