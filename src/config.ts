export interface Config {
  accessToken: string;
  appSecret: string;
  verifyToken: string;
  igUserId: string;
  igUsername: string;
  keywords: string[];
  guideUrl: string;
  mediaIds: string[];
  requireFollow: boolean;
  graphApiVersion: string;
}

function list(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  // IG_USER_ID and IG_USERNAME are optional: they're looked up from the token (see account.ts).
  const required = ["IG_ACCESS_TOKEN", "IG_APP_SECRET", "WEBHOOK_VERIFY_TOKEN", "GUIDE_URL"] as const;
  const missing = required.filter((k) => !env[k]);
  if (missing.length) {
    throw new Error(`Missing environment variables: ${missing.join(", ")}`);
  }

  const keywords = list(env.KEYWORDS).map((k) => k.toLowerCase());

  return {
    accessToken: env.IG_ACCESS_TOKEN!,
    appSecret: env.IG_APP_SECRET!,
    verifyToken: env.WEBHOOK_VERIFY_TOKEN!,
    igUserId: env.IG_USER_ID ?? "",
    igUsername: (env.IG_USERNAME ?? "").replace(/^@/, ""),
    keywords: keywords.length ? keywords : ["guide"],
    guideUrl: env.GUIDE_URL!,
    mediaIds: list(env.MEDIA_IDS),
    requireFollow: env.REQUIRE_FOLLOW !== "false",
    graphApiVersion: env.GRAPH_API_VERSION || "v23.0",
  };
}
