import type { Config } from "./config.js";
import type { InstagramApi } from "./instagram.js";
import {
  PAYLOAD_CHECK_FOLLOW,
  PAYLOAD_GET_GUIDE,
  guideMessage,
  notFollowingMessage,
  openerFallbackMessage,
  openerMessage,
  randomPublicReply,
} from "./messages.js";

// ---- Webhook payload shapes (only the fields we use) ----

export interface CommentValue {
  id: string;
  text?: string;
  from?: { id: string; username?: string };
  media?: { id: string };
  parent_id?: string;
}

export interface MessagingEvent {
  sender: { id: string };
  recipient: { id: string };
  message?: {
    mid?: string;
    text?: string;
    is_echo?: boolean;
    quick_reply?: { payload: string };
  };
  postback?: { payload: string; title?: string };
}

export interface WebhookBody {
  object: string;
  entry?: Array<{
    id: string;
    changes?: Array<{ field: string; value: unknown }>;
    messaging?: MessagingEvent[];
  }>;
}

export interface Deps {
  config: Config;
  ig: InstagramApi;
  log?: (...args: unknown[]) => void;
}

// ---- Helpers ----

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Returns the first keyword that appears as a whole word in text, or null. */
export function matchKeyword(text: string | undefined, keywords: string[]): string | null {
  if (!text) return null;
  for (const k of keywords) {
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegex(k)}($|[^\\p{L}\\p{N}])`, "iu");
    if (re.test(text)) return k;
  }
  return null;
}

// ---- Core flow ----

export async function handleWebhook(body: WebhookBody, deps: Deps): Promise<void> {
  if (body.object !== "instagram") return;
  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field === "comments") {
        await safe(deps, () => handleComment(change.value as CommentValue, deps));
      }
    }
    for (const event of entry.messaging ?? []) {
      await safe(deps, () => handleMessaging(event, deps));
    }
  }
}

async function safe(deps: Deps, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
  } catch (err) {
    (deps.log ?? console.error)("[bot] error handling event:", err);
  }
}

export async function handleComment(comment: CommentValue, deps: Deps): Promise<void> {
  const { config, ig } = deps;
  if (!comment?.id || !comment.from) return;
  if (comment.from.id === config.igUserId) return; // our own replies - avoid loops
  if (config.mediaIds.length && !config.mediaIds.includes(comment.media?.id ?? "")) return;

  const keyword = matchKeyword(comment.text, config.keywords);
  if (!keyword) return;

  // DM first (that's what matters), then the public reply.
  try {
    await ig.privateReply(comment.id, openerMessage());
  } catch (err) {
    (deps.log ?? console.error)("[bot] private reply with button failed, retrying as text:", err);
    await ig.privateReply(comment.id, openerFallbackMessage(keyword));
  }

  try {
    await ig.replyToComment(comment.id, randomPublicReply());
  } catch (err) {
    (deps.log ?? console.error)("[bot] public comment reply failed:", err);
  }
}

export async function handleMessaging(event: MessagingEvent, deps: Deps): Promise<void> {
  const { config } = deps;
  const userId = event.sender?.id;
  if (!userId || userId === config.igUserId) return;
  if (event.message?.is_echo) return; // messages we sent

  const payload = event.message?.quick_reply?.payload ?? event.postback?.payload;
  if (payload === PAYLOAD_GET_GUIDE || payload === PAYLOAD_CHECK_FOLLOW) {
    await deliverGuide(userId, deps);
    return;
  }

  // Someone DMs the keyword directly.
  if (matchKeyword(event.message?.text, config.keywords)) {
    await deliverGuide(userId, deps);
  }
}

/** Follow check -> send guide, or ask them to follow with a re-check button. */
export async function deliverGuide(userId: string, deps: Deps): Promise<void> {
  const { config, ig } = deps;

  if (config.requireFollow) {
    let follows: boolean;
    try {
      follows = await ig.isFollower(userId);
    } catch (err) {
      // Fail open: if Instagram won't tell us, don't trap the user in a loop.
      (deps.log ?? console.error)("[bot] follow check failed, sending guide anyway:", err);
      follows = true;
    }
    if (!follows) {
      await ig.sendMessage(userId, notFollowingMessage(config.igUsername));
      return;
    }
  }

  await ig.sendMessage(userId, guideMessage(config.guideUrl));
}
