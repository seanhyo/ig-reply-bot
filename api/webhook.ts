// Vercel serverless function at /api/webhook
import { resolveAccount } from "../src/account.js";
import { handleWebhook, type WebhookBody } from "../src/bot.js";
import { loadConfig } from "../src/config.js";
import { createInstagramApi } from "../src/instagram.js";
import { verifySignature } from "../src/signature.js";

// Meta calls this once when you save the webhook URL in the dashboard.
export async function GET(request: Request): Promise<Response> {
  const config = loadConfig();
  const params = new URL(request.url).searchParams;
  if (params.get("hub.mode") === "subscribe" && params.get("hub.verify_token") === config.verifyToken) {
    return new Response(params.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

// Meta calls this for every comment / DM / button tap.
export async function POST(request: Request): Promise<Response> {
  const config = loadConfig();
  const raw = await request.text();

  if (!verifySignature(raw, request.headers.get("x-hub-signature-256"), config.appSecret)) {
    return new Response("Invalid signature", { status: 401 });
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  // Process before responding: serverless functions may be frozen after the response is sent.
  // Errors are logged; we always return 200 so Meta doesn't retry-storm.
  try {
    const full = await resolveAccount(config);
    await handleWebhook(body, { config: full, ig: createInstagramApi(full) });
  } catch (err) {
    console.error("[webhook] failed:", err);
  }
  return new Response("EVENT_RECEIVED", { status: 200 });
}
