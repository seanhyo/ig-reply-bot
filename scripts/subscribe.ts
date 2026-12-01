// One-time step: tells Meta to send comment/DM webhooks for your Instagram account to this app.
// Run AFTER configuring the webhook callback URL in the Meta dashboard: `npm run subscribe`
try {
  process.loadEnvFile(".env");
} catch {}

const { IG_ACCESS_TOKEN: token, IG_USER_ID: igUserId } = process.env;
const version = process.env.GRAPH_API_VERSION || "v23.0";
if (!token || !igUserId) {
  console.error("IG_ACCESS_TOKEN and IG_USER_ID must be set in .env");
  process.exit(1);
}

const fields = "comments,messages,messaging_postbacks";
const res = await fetch(
  `https://graph.facebook.com/${version}/${igUserId}/subscribed_apps?subscribed_fields=${fields}`,
  { method: "POST", headers: { Authorization: `Bearer ${token}` } },
);
const data: any = await res.json();
if (!res.ok || !data?.success) {
  console.error("❌ Subscribe failed:", data?.error?.message ?? data);
  process.exit(1);
}
console.log(`✅ Subscribed your account to: ${fields}`);
