// Checks that IG_ACCESS_TOKEN works and prints the values for IG_USER_ID / IG_USERNAME.
// Never prints the token itself.
try {
  process.loadEnvFile(".env");
} catch {
  console.error("No .env file found. Run: cp .env.example .env");
  process.exit(1);
}

const token = process.env.IG_ACCESS_TOKEN;
const version = process.env.GRAPH_API_VERSION || "v23.0";
if (!token) {
  console.error("IG_ACCESS_TOKEN is empty in .env");
  process.exit(1);
}

const res = await fetch(
  `https://graph.facebook.com/${version}/me/assigned_instagram_accounts?fields=id,username`,
  { headers: { Authorization: `Bearer ${token}` } },
);
const data: any = await res.json();

if (!res.ok || !data?.data?.length) {
  console.error("❌ Token check failed:", data?.error?.message ?? "no Instagram accounts assigned to this token");
  console.error("Generate the token under 'API setup with Unified login' in the Meta dashboard.");
  process.exit(1);
}

console.log("✅ Token works!\n");
for (const acct of data.data) {
  console.log(`IG_USER_ID=${acct.id}`);
  console.log(`IG_USERNAME=${acct.username}\n`);
}
