# Instagram Reply Bot

A free, self-hosted alternative to ManyChat for Instagram:

1. Someone comments a keyword (e.g. `guide`) on your post or reel.
2. The bot replies publicly and sends them a DM with a button.
3. When they tap it, the bot checks whether they follow you.
4. Followers get your guide link. Everyone else gets a "follow first" nudge with a re-check button.

DMing the keyword works too.

It runs on Vercel's free Hobby plan and Meta's free Instagram API, so there's no monthly fee and no contact limit.

## Setup

**Follow the step-by-step guide: https://sean-hyo-projects.vercel.app/instagram-reply-bot**

You don't need any code or a terminal. In short:

1. Switch your Instagram to a Creator account.
2. Create a Meta app ("Manage messaging & content on Instagram" → API setup with Unified login), generate an access token and copy the App secret.
3. Click **Use this template → Create a new repository** on this page. Then in Vercel, go to **Add New… → Project**, import your new repo, add the five settings below and click **Deploy**.
4. In Meta, set the webhook callback to `https://YOUR-PROJECT.vercel.app/api/webhook` and subscribe to `comments`, `messages` and `messaging_postbacks`.
5. Open `https://YOUR-PROJECT.vercel.app/api/setup?token=YOUR_VERIFY_TOKEN` once to connect your account.
6. Comment your keyword from a second account to test it.

**Prefer to have Claude do it?** Open [Claude Code](https://claude.com/claude-code) and paste:

```
Clone https://github.com/seanhyo/ig-reply-bot into a new folder, then follow .claude/commands/setup-bot.md inside it to set up my Instagram Reply Bot.
```

If you're already in this folder, just type `/setup-bot`.

## Settings (Vercel → Settings → Environment Variables)

| Name | Required | What it is |
|---|---|---|
| `IG_ACCESS_TOKEN` | yes | Access token from "API setup with Unified login" (starts with `EAA`) |
| `IG_APP_SECRET` | yes | Meta App Dashboard → App settings → Basic → App secret |
| `WEBHOOK_VERIFY_TOKEN` | yes | Any phrase you make up. Use the same one in Meta's webhook settings. |
| `GUIDE_URL` | yes | The link the bot sends |
| `KEYWORDS` | no | Comma-separated trigger words. Default: `guide` |
| `MEDIA_IDS` | no | Only react on these post IDs (comma-separated) |
| `REQUIRE_FOLLOW` | no | Set to `false` to skip the follow check |
| `IG_USER_ID`, `IG_USERNAME` | no | Detected automatically from the token |
| `GRAPH_API_VERSION` | no | Default: `v23.0` |

After changing a setting, redeploy (Deployments → ⋯ → Redeploy).

## Changing the messages

Edit the text in [`src/messages.ts`](src/messages.ts) and commit. Vercel redeploys automatically.

## Endpoints

- `/api/webhook`: receives comments, DMs and button taps from Meta. Requests are verified with `X-Hub-Signature-256`.
- `/api/setup?token=…`: checks your token and subscribes your Instagram account to webhook events.
- `/privacy`: a basic privacy policy page you can give Meta when switching the app to Live.

## Local development (optional)

```bash
npm install
cp .env.example .env   # fill it in
npm test
npm run dev            # http://localhost:3000/api/webhook
```

## Notes

- Instagram's rules apply. There's one private reply per comment, and you can only message someone within 24 hours of their last message or button tap.
- The follow check uses a field Meta doesn't fully document for this login type. If it fails, the bot sends the guide anyway so nobody gets stuck.
- Vercel's Hobby plan is for non-commercial use. If the bot supports a business, use Vercel Pro.

MIT License
