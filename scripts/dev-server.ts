// Local server for testing: `npm run dev`, then expose it with a tunnel
// (e.g. `npx cloudflared tunnel --url http://localhost:3000`) and use
// https://<tunnel>/api/webhook as the callback URL in the Meta dashboard.
import { createServer } from "node:http";

try {
  process.loadEnvFile(".env");
} catch {
  console.warn("No .env file found - copy .env.example to .env and fill it in.");
}

const { GET, POST } = await import("../api/webhook.js");
const PORT = Number(process.env.PORT ?? 3000);

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
  if (url.pathname !== "/api/webhook") {
    res.writeHead(404).end("Not found");
    return;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const body = Buffer.concat(chunks);

  const request = new Request(url, {
    method: req.method,
    headers: req.headers as Record<string, string>,
    body: req.method === "POST" ? body : undefined,
  });

  try {
    const response = req.method === "POST" ? await POST(request) : await GET(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  } catch (err) {
    console.error(err);
    res.writeHead(500).end("Server error");
  }
}).listen(PORT, () => console.log(`Webhook listening on http://localhost:${PORT}/api/webhook`));
