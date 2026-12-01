import type { Config } from "./config.js";

// If IG_USER_ID / IG_USERNAME aren't set, look them up from the token once and cache them.
let cached: { id: string; username: string } | null = null;

export async function resolveAccount(cfg: Config): Promise<Config> {
  if (cfg.igUserId && cfg.igUsername) return cfg;
  if (!cached) {
    const res = await fetch(
      `https://graph.facebook.com/${cfg.graphApiVersion}/me/assigned_instagram_accounts?fields=id,username`,
      { headers: { Authorization: `Bearer ${cfg.accessToken}` } },
    );
    const data: any = await res.json().catch(() => ({}));
    const acct = data?.data?.[0];
    if (!res.ok || !acct) {
      throw new Error(
        `Could not find the Instagram account for this token: ${data?.error?.message ?? "no account assigned"}`,
      );
    }
    cached = { id: acct.id, username: acct.username };
  }
  return {
    ...cfg,
    igUserId: cfg.igUserId || cached.id,
    igUsername: cfg.igUsername || cached.username,
  };
}

/** Subscribes the Instagram account to this app's webhooks. */
export async function subscribeAccount(cfg: Config, fields = "comments,messages,messaging_postbacks") {
  const res = await fetch(
    `https://graph.facebook.com/${cfg.graphApiVersion}/${cfg.igUserId}/subscribed_apps?subscribed_fields=${fields}`,
    { method: "POST", headers: { Authorization: `Bearer ${cfg.accessToken}` } },
  );
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    throw new Error(data?.error?.message ?? "Subscribe failed");
  }
  return fields;
}
