// One-click setup check: open /api/setup?token=<WEBHOOK_VERIFY_TOKEN> in a browser.
// Confirms the access token works and subscribes your Instagram account to the webhooks.
import { resolveAccount, subscribeAccount } from "../src/account.js";
import { loadConfig } from "../src/config.js";

function page(title: string, body: string, status = 200): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>
:root{--bg:#fafaf9;--fg:#1c1917;--muted:#57534e;--card:#fff;--line:#e7e5e4}
@media (prefers-color-scheme:dark){:root{--bg:#0c0a09;--fg:#f5f5f4;--muted:#a8a29e;--card:#1c1917;--line:#292524}}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 system-ui,-apple-system,sans-serif;display:grid;place-items:center;min-height:100vh;padding:16px;box-sizing:border-box}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:28px;max-width:480px;width:100%}
h1{font-size:1.4rem;margin:0 0 8px}p{color:var(--muted);margin:8px 0}code{font-size:.9em}
</style></head><body><div class="card"><h1>${title}</h1>${body}</div></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function GET(request: Request): Promise<Response> {
  let config;
  try {
    config = loadConfig();
  } catch (err) {
    return page("Missing settings", `<p>${esc(String((err as Error).message))}</p><p>Add them in Vercel → Settings → Environment Variables, then redeploy.</p>`, 500);
  }

  const token = new URL(request.url).searchParams.get("token");
  if (token !== config.verifyToken) {
    return page("Add your verify token", "<p>Open this page as <code>/api/setup?token=YOUR_WEBHOOK_VERIFY_TOKEN</code>.</p>", 403);
  }

  try {
    const full = await resolveAccount(config);
    const fields = await subscribeAccount(full);
    return page(
      "You're connected",
      `<p>Instagram account: <strong>@${esc(full.igUsername)}</strong></p>
       <p>Listening for: <code>${esc(fields)}</code></p>
       <p>Trigger words: <code>${esc(full.keywords.join(", "))}</code></p>
       <p>Now comment one of them on your post from a <strong>different</strong> Instagram account to test.</p>`,
    );
  } catch (err) {
    return page("Something's off", `<p>${esc(String((err as Error).message))}</p><p>Check that your access token came from <strong>API setup with Unified login</strong> and is pasted correctly in Vercel.</p>`, 500);
  }
}
