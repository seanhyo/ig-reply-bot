---
description: Set up and deploy the Instagram Reply Bot step by step (GitHub, Vercel and the Meta webhook)
---

# Set up the Instagram Reply Bot

You're helping a creator, probably not a developer, deploy this bot: they're on this repo's folder or about to clone it. Keep messages short and friendly. Do one step at a time, and wait for the user to confirm each manual step before moving on.

Full human guide, which you can link: https://sean-hyo-projects.vercel.app/instagram-reply-bot

## Ground rules

- **Never ask the user to paste the access token or app secret into the chat, and never print them.** The user pastes them into `.env` themselves, and you read them from there.
- Ask before creating a GitHub repo, pushing, or creating a Vercel project, and say what name and visibility you'll use.
- The user does the Instagram and Meta dashboard steps. You don't log in to Meta, Instagram, GitHub or Vercel for them. When a login is needed, ask them to run it with the `!` prefix, e.g. `! gh auth login`.
- Meta's dashboard changes often. If a button name doesn't match, help them find the closest equivalent.

## 0. Get the code

If the current folder isn't this repo, i.e. there's no `api/webhook.ts`:

1. Clone https://github.com/seanhyo/ig-reply-bot into a new folder named `ig-reply-bot`.
2. Work inside that folder.
3. Remove the `origin` remote, because the user will get their own repo.

## 1. Check the tools

- `node -v` must be 20 or newer. If it's missing, tell them how to install it (https://nodejs.org, LTS version), or use `brew install node` on a Mac if Homebrew exists.
- `git --version`.
- `gh --version`. If it's missing, offer to install it (`brew install gh` on a Mac, otherwise https://cli.github.com). Then run `gh auth status`; if they aren't logged in, ask them to run `! gh auth login`.
- `npx vercel whoami`. If they aren't logged in, ask them to run `! npx vercel login`. They need a free Hobby account at https://vercel.com/signup, and "Continue with GitHub" is easiest.
- Run `npm install`.

## 2. Instagram (the user does this on their phone)

1. Switch to a professional **Creator** account: Profile → menu → Account type and tools → Switch to professional account.
2. In Settings, search "connected tools" and turn on **Allow access to messages**. Newer accounts may not show this option; that's fine.

## 3. Meta app (the user does this at developers.facebook.com)

1. My Apps → Create App, any name. Use case: **Manage messaging & content on Instagram**.
2. If asked, create a free **business portfolio**. No verification is needed.
3. Use cases → **API setup with Unified login**. Ignore "with Facebook login".
4. Add their Instagram account. If asked for a role, choose **Instagram Tester**, then accept the invite in Instagram (Settings → "Apps and websites" → Tester invites).
5. **Generate an access token.** It starts with `EAA`.
6. App settings → Basic → **App secret** → Show.

## 4. Settings file

1. Copy `.env.example` to `.env`.
2. Generate a random `WEBHOOK_VERIFY_TOKEN` yourself (e.g. `openssl rand -hex 8`, prefixed with `verify-`) and write it into `.env`.
3. Ask the user, in chat, for their trigger **keywords** (default `guide`) and their **guide link**, then write `KEYWORDS` and `GUIDE_URL` into `.env`. These aren't secret.
4. Open `.env` for them: `open -e .env` on a Mac, `notepad .env` on Windows, or give them the full path. Ask them to paste the token after `IG_ACCESS_TOKEN=` and the secret after `IG_APP_SECRET=`, save the file, and tell you when they're done.
5. Verify without printing secrets: `npm run whoami` should show their Instagram username. Write the printed `IG_USER_ID` and `IG_USERNAME` into `.env`.
   - If it fails, the token is usually from the wrong place. It must come from "API setup with Unified login".
6. Run `npm test` as a sanity check.

`.env` is git-ignored. Make sure it never gets committed.

## 5. Their own GitHub repo

1. Ask for their preferred project name (lowercase, dashes; suggest `<handle>-reply-bot`) and whether it should be private. Private is the default.
2. Commit any changes.
3. Run `gh repo create <name> --private --source . --push`, or `--public` if they chose that.

## 6. Vercel

1. Link a new project with the same name: `npx vercel link --yes --project <name>`. If the CLI asks questions, accept the defaults.
2. Add each setting from `.env` to Production without echoing values, e.g. for each NAME:
   `grep "^NAME=" .env | cut -d= -f2- | tr -d '\n' | npx vercel env add NAME production`
   Do this for IG_ACCESS_TOKEN, IG_APP_SECRET, WEBHOOK_VERIFY_TOKEN, IG_USER_ID, IG_USERNAME, KEYWORDS, GUIDE_URL, and REQUIRE_FOLLOW if it's set.
3. Optionally connect the GitHub repo so edits auto-deploy: `npx vercel git connect`.
4. Deploy: `npx vercel deploy --prod --yes`. Note the production URL, `https://<project>.vercel.app`.
5. Check it's live: a GET on `/api/webhook?hub.mode=subscribe&hub.verify_token=<token>&hub.challenge=ok` should return `ok`.

## 7. Webhook in Meta (the user does this)

1. Meta app → API setup with Unified login → **Configure webhooks**.
2. Callback URL: `https://<project>.vercel.app/api/webhook`. Give them the exact URL.
3. Verify token: the `WEBHOOK_VERIFY_TOKEN` from `.env`. Tell them it's in `.env`; they can copy it from the file.
4. Click **Verify and save**, then subscribe to `comments`, `messages` and `messaging_postbacks`.

## 8. Connect the account

Request `https://<project>.vercel.app/api/setup?token=<WEBHOOK_VERIFY_TOKEN>` yourself. Expect "You're connected" with their username. If there's an error, read the message and help fix it.

## 9. Test

Ask them to comment their keyword on one of their posts **from a different Instagram account**: once without following (they should get the nudge) and once after following (they should get the guide).

If nothing happens:
- Check `npx vercel logs <project-url>`.
- If no events arrive at all, the Meta app may need to be switched to **Live**, which needs a privacy policy URL. Use `https://<project>.vercel.app/privacy`.
- If you see "Invalid signature", the app secret is wrong.
- If comments work but DMs don't, their Instagram may need to be linked to a Facebook Page.

## Done

Summarize their URLs: the site, the GitHub repo, and the Meta webhook. Then explain how to change things later:
- **Keywords and link:** edit them in Vercel → Settings → Environment Variables, then redeploy.
- **Message text:** it's in `src/messages.ts`.
