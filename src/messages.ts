// All the copy the bot sends. Edit freely.
import type { OutgoingMessage } from "./instagram.js";

export const PAYLOAD_GET_GUIDE = "GET_GUIDE";
export const PAYLOAD_CHECK_FOLLOW = "CHECK_FOLLOW";

// Public replies under the comment. One is picked at random so it doesn't look spammy.
export const PUBLIC_REPLIES = [
  "Sent you a DM 📩",
  "Check your DMs! 📬",
  "Just messaged you 🙌",
  "It's in your inbox ✨",
];

export function randomPublicReply(): string {
  return PUBLIC_REPLIES[Math.floor(Math.random() * PUBLIC_REPLIES.length)];
}

// First DM after someone comments. The button tap counts as the user messaging you,
// which is what lets the bot check follow status.
export function openerMessage(): OutgoingMessage {
  return {
    text: "Hey! 👋 Thanks for the comment. Tap below and I'll send you the guide.",
    quick_replies: [
      { content_type: "text", title: "Send me the guide 📘", payload: PAYLOAD_GET_GUIDE },
    ],
  };
}

// Fallback if Instagram rejects buttons in the comment private reply.
export function openerFallbackMessage(keyword: string): OutgoingMessage {
  return { text: `Hey! 👋 Reply "${keyword.toUpperCase()}" here and I'll send you the guide.` };
}

export function notFollowingMessage(username: string): OutgoingMessage {
  return {
    text: `Almost there! Follow @${username} first, then tap below and I'll send it right over 👇`,
    quick_replies: [
      { content_type: "text", title: "I followed ✅", payload: PAYLOAD_CHECK_FOLLOW },
    ],
  };
}

export function guideMessage(url: string): OutgoingMessage {
  return {
    attachment: {
      type: "template",
      payload: {
        template_type: "generic",
        elements: [
          {
            title: "Here's your free guide 🎉",
            subtitle: "Tap below to open it.",
            buttons: [{ type: "web_url", url, title: "Open the guide" }],
          },
        ],
      },
    },
  };
}
