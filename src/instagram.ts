import type { Config } from "./config.js";

// Uses Meta's "Instagram API with Unified Login": a system user token (starts with EAA)
// on graph.facebook.com. No Facebook Page needed.

export interface QuickReply {
  content_type: "text";
  title: string;
  payload: string;
}

export type OutgoingMessage =
  | { text: string; quick_replies?: QuickReply[] }
  | {
      attachment: {
        type: "template";
        payload: {
          template_type: "generic";
          elements: Array<{
            title: string;
            subtitle?: string;
            image_url?: string;
            buttons: Array<{ type: "web_url"; url: string; title: string }>;
          }>;
        };
      };
    };

/** Everything the bot needs from Instagram. Swappable for a fake in tests. */
export interface InstagramApi {
  replyToComment(commentId: string, text: string): Promise<void>;
  privateReply(commentId: string, message: OutgoingMessage): Promise<void>;
  sendMessage(recipientId: string, message: OutgoingMessage): Promise<void>;
  isFollower(userId: string): Promise<boolean>;
}

export class InstagramApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: unknown,
  ) {
    super(message);
  }
}

export function createInstagramApi(cfg: Config): InstagramApi {
  const base = `https://graph.facebook.com/${cfg.graphApiVersion}`;

  async function call(path: string, init: RequestInit = {}): Promise<any> {
    const res = await fetch(base + path, {
      ...init,
      headers: {
        Authorization: `Bearer ${cfg.accessToken}`,
        "Content-Type": "application/json",
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = (data as any)?.error?.message ?? res.statusText;
      throw new InstagramApiError(`Instagram API ${path} failed: ${msg}`, res.status, data);
    }
    return data;
  }

  return {
    async replyToComment(commentId, text) {
      await call(`/${commentId}/replies`, {
        method: "POST",
        body: JSON.stringify({ message: text }),
      });
    },
    async privateReply(commentId, message) {
      await call(`/${cfg.igUserId}/messages`, {
        method: "POST",
        body: JSON.stringify({ recipient: { comment_id: commentId }, message }),
      });
    },
    async sendMessage(recipientId, message) {
      await call(`/${cfg.igUserId}/messages`, {
        method: "POST",
        body: JSON.stringify({ recipient: { id: recipientId }, message }),
      });
    },
    async isFollower(userId) {
      const data = await call(`/${userId}?fields=is_user_follow_business`);
      return data?.is_user_follow_business === true;
    },
  };
}
