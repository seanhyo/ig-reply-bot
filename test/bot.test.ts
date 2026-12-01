import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { handleWebhook, matchKeyword, type WebhookBody } from "../src/bot.js";
import type { Config } from "../src/config.js";
import type { InstagramApi, OutgoingMessage } from "../src/instagram.js";
import { PAYLOAD_CHECK_FOLLOW, PAYLOAD_GET_GUIDE } from "../src/messages.js";
import { verifySignature } from "../src/signature.js";

const config: Config = {
  accessToken: "t",
  appSecret: "secret",
  verifyToken: "v",
  igUserId: "ME",
  igUsername: "mybrand",
  keywords: ["guide"],
  guideUrl: "https://example.com/guide",
  mediaIds: [],
  requireFollow: true,
  graphApiVersion: "v23.0",
};

function fakeIg(opts: { follows?: boolean; followThrows?: boolean; buttonsFail?: boolean } = {}) {
  const calls: Array<{ fn: string; args: unknown[] }> = [];
  const ig: InstagramApi = {
    async replyToComment(...args) {
      calls.push({ fn: "replyToComment", args });
    },
    async privateReply(id, msg: OutgoingMessage) {
      if (opts.buttonsFail && "quick_replies" in msg && msg.quick_replies) throw new Error("no buttons");
      calls.push({ fn: "privateReply", args: [id, msg] });
    },
    async sendMessage(...args) {
      calls.push({ fn: "sendMessage", args });
    },
    async isFollower() {
      if (opts.followThrows) throw new Error("api down");
      return opts.follows ?? false;
    },
  };
  return { ig, calls };
}

const comment = (text: string, fromId = "U1", mediaId = "M1"): WebhookBody => ({
  object: "instagram",
  entry: [{ id: "ME", changes: [{ field: "comments", value: { id: "C1", text, from: { id: fromId }, media: { id: mediaId } } }] }],
});

const dm = (event: object): WebhookBody => ({
  object: "instagram",
  entry: [{ id: "ME", messaging: [{ sender: { id: "U1" }, recipient: { id: "ME" }, ...event }] }],
});

const quiet = () => {};

test("matchKeyword matches whole words, case-insensitive", () => {
  assert.equal(matchKeyword("GUIDE please!", ["guide"]), "guide");
  assert.equal(matchKeyword("send the guide 🙏", ["guide"]), "guide");
  assert.equal(matchKeyword("guided tour", ["guide"]), null);
  assert.equal(matchKeyword("", ["guide"]), null);
});

test("keyword comment -> private reply with button + public reply", async () => {
  const { ig, calls } = fakeIg();
  await handleWebhook(comment("Guide!"), { config, ig, log: quiet });
  assert.deepEqual(calls.map((c) => c.fn), ["privateReply", "replyToComment"]);
  const msg = calls[0].args[1] as any;
  assert.equal(msg.quick_replies[0].payload, PAYLOAD_GET_GUIDE);
});

test("non-keyword comment and own comments are ignored", async () => {
  const { ig, calls } = fakeIg();
  await handleWebhook(comment("nice post"), { config, ig, log: quiet });
  await handleWebhook(comment("guide", "ME"), { config, ig, log: quiet });
  assert.equal(calls.length, 0);
});

test("MEDIA_IDS filter limits which posts trigger", async () => {
  const { ig, calls } = fakeIg();
  const cfg = { ...config, mediaIds: ["M2"] };
  await handleWebhook(comment("guide", "U1", "M1"), { config: cfg, ig, log: quiet });
  assert.equal(calls.length, 0);
  await handleWebhook(comment("guide", "U1", "M2"), { config: cfg, ig, log: quiet });
  assert.equal(calls.length, 2);
});

test("private reply falls back to text if buttons are rejected", async () => {
  const { ig, calls } = fakeIg({ buttonsFail: true });
  await handleWebhook(comment("guide"), { config, ig, log: quiet });
  const msg = calls.find((c) => c.fn === "privateReply")!.args[1] as any;
  assert.match(msg.text, /Reply "GUIDE"/);
});

test("button tap + following -> sends guide", async () => {
  const { ig, calls } = fakeIg({ follows: true });
  await handleWebhook(dm({ message: { text: "Send me the guide 📘", quick_reply: { payload: PAYLOAD_GET_GUIDE } } }), { config, ig, log: quiet });
  assert.equal(calls.length, 1);
  assert.equal((calls[0].args[1] as any).attachment.payload.elements[0].buttons[0].url, config.guideUrl);
});

test("button tap + not following -> follow nudge with re-check button", async () => {
  const { ig, calls } = fakeIg({ follows: false });
  await handleWebhook(dm({ message: { text: "x", quick_reply: { payload: PAYLOAD_CHECK_FOLLOW } } }), { config, ig, log: quiet });
  const msg = calls[0].args[1] as any;
  assert.match(msg.text, /@mybrand/);
  assert.equal(msg.quick_replies[0].payload, PAYLOAD_CHECK_FOLLOW);
});

test("DM keyword triggers delivery; echoes are ignored", async () => {
  const { ig, calls } = fakeIg({ follows: true });
  await handleWebhook(dm({ message: { text: "guide" } }), { config, ig, log: quiet });
  await handleWebhook(dm({ message: { text: "guide", is_echo: true } }), { config, ig, log: quiet });
  assert.equal(calls.length, 1);
});

test("follow check error fails open and REQUIRE_FOLLOW=false skips it", async () => {
  const a = fakeIg({ followThrows: true });
  await handleWebhook(dm({ message: { text: "guide" } }), { config, ig: a.ig, log: quiet });
  assert.ok("attachment" in (a.calls[0].args[1] as any));

  const b = fakeIg({ follows: false });
  await handleWebhook(dm({ message: { text: "guide" } }), { config: { ...config, requireFollow: false }, ig: b.ig, log: quiet });
  assert.ok("attachment" in (b.calls[0].args[1] as any));
});

test("signature verification", () => {
  const body = '{"object":"instagram"}';
  const sig = "sha256=" + createHmac("sha256", "secret").update(body).digest("hex");
  assert.equal(verifySignature(body, sig, "secret"), true);
  assert.equal(verifySignature(body, sig, "wrong"), false);
  assert.equal(verifySignature(body, null, "secret"), false);
});
