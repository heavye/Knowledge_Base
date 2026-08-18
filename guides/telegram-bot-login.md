---
layout: guide
title: "Telegram bot login"
subtitle: "Passwordless sign-in that yields a verified phone number — deep link, contact share, webhook, polling"
description: "How to build passwordless Telegram bot login: the trade-off against the Login Widget, the 8-message handshake, 9 build steps with real code, and the security checklist."
permalink: /guides/telegram-bot-login/
updated: 2026-08-18
tags: [auth, telegram, node, prisma, react-native, security]
stack: "Express 5 · Prisma · Postgres · Next.js · Expo"
mermaid: true
---

> **What this is:** a one-tap sign-in flow with no password, no SMS cost, and no phone
> number typed by hand. The user taps a button, lands in your Telegram bot, taps
> **Share Phone Number**, and is already logged in on the tab they came from.
>
> This is written from a **production implementation** — a consumer app in a region where
> Telegram is the default messaging app and a phone number *is* the account. Every snippet is
> shipped code with names genericized. Stack: Express 5 + Prisma + Postgres on the API,
> Next.js on web, Expo / React Native on mobile — but the mechanism is stack-agnostic.
>
> **No credentials appear in this document.** Generate your own in step 1.

---

## 1. Why a bot, and not the Telegram Login Widget

Telegram offers two authentication routes. They solve different problems.

| | Login Widget / `hash` check | **Bot deep link + contact share** (what we run) |
|---|---|---|
| What you get back | Telegram user id, name, username, photo. **No phone number.** | Telegram user id **and the verified phone number**, because the user explicitly shares their contact |
| How you trust it | Verify an HMAC-SHA256 hash of the payload against the bot token | Nothing to verify client-side — the fact arrives on **our server** from Telegram's servers over our webhook |
| Works in a native app | Awkward: an embedded iframe script meant for web | Yes. A plain deep link plus polling — **no native module**, runs in Expo Go |
| Domain setup | Requires `/setdomain` in BotFather, one domain per bot | No domain binding. Any client, any origin, localhost included |

**The phone number is the whole reason.** Where phone *is* the account — it's how users
already reach each other, and it's what an SMS-OTP signup would have keyed on anyway — this
flow produces a phone-verified account without sending a single SMS.

### Design consequence

Because the phone arrives *from Telegram*, the user never types it. The Telegram button
therefore **skips the phone form entirely** rather than sitting under it. Our first version
made phone required and compared it to what Telegram sent; that comparison now runs only
when a phone happens to already be known, purely as a mismatch warning
(`TelegramVerification.phone` is nullable for exactly this reason).

---

## 2. The handshake

Eight messages across three parties. Nothing is held in memory — the only shared state is
one short-lived database row keyed by a random token.

```mermaid
sequenceDiagram
    participant C as Client (web / mobile)
    participant A as Our API
    participant T as Telegram

    C->>A: 1. POST /auth/telegram/start
    A-->>C: 2. { token, telegramUrl } — row written, expires in 10 min
    C->>T: 3. open t.me/yourapp_bot?start=verify_<token>
    T->>A: 4. webhook: "/start verify_<token>"
    A-->>T: 5. sendMessage + request_contact keyboard
    T->>A: 6. webhook: contact { phone_number } → upsert user, mark completed
    loop every 3s, up to 10 min
        C->>A: 7. GET /auth/telegram/check/:token
    end
    A-->>C: 8. { accessToken, refreshToken, user } — row deleted
```

Two properties make this both safe and simple:

- The token is **only a claim ticket.** Holding it lets you ask "is this done yet?", and the
  answer is `pending` until Telegram itself tells our server otherwise.
- The session is **minted server-side at step 8**, from a row our webhook wrote. A stolen
  token buys nothing unless the thief also completes the contact share from a real Telegram
  account.

---

## 3. Reference layout

The shape this took in a pnpm + Turborepo monorepo. Useful as a map of *what pieces exist*,
even if your paths differ.

| Concern | File |
|---|---|
| Bootstrap — registers the webhook on boot | `apps/api/src/index.ts` → `registerTelegramWebhook()` |
| Env schema (bot token, username, webhook secret) | `apps/api/src/config/env.ts` |
| Routes `start` + `check` | `apps/api/src/routes/v1/auth.routes.ts` |
| Webhook route (secret-header guarded) | `apps/api/src/routes/v1/telegram.routes.ts` → `POST /telegram/webhook` |
| HTTP handlers | `apps/api/src/controllers/auth.controller.ts` → `createTelegramVerification`, `checkTelegramVerification` |
| **Webhook brain** — `/start`, contact share, `sendMessage`, phone normalization | `apps/api/src/services/telegram.service.ts` → `handleTelegramWebhook` |
| Lower-level Bot API wrapper (channels/auto-post, not login) | `apps/api/src/services/telegram-bot.service.ts` |
| Token minting | `apps/api/src/utils/jwt.ts` |
| Provider advertisement (`GET /auth/providers`) | `apps/api/src/auth/passport.ts` → `getConfiguredProviders()` |
| Schema | `packages/database/prisma/schema.prisma` → `TelegramVerification`, `User.telegramId` |
| Web: button, poll, waiting state | `apps/web/app/[locale]/(auth)/login/page.tsx` → `handleTelegramVerify` |
| Web: renders the button only when configured | `apps/web/components/auth/social-buttons.tsx` |
| Mobile: deep link + foreground-aware polling | `apps/mobile/hooks/use-telegram-auth.ts` |
| Mobile: login screen wiring | `apps/mobile/app/(auth)/login.tsx` |

**Layering rule:** the controller owns HTTP shape, the service owns Telegram + business
logic and never touches `req`/`res`. That separation matters because the webhook and the
polling endpoint enter the same state machine from opposite directions.

**Outside a monorepo** this collapses to five files: a Prisma model, a routes file, a
controller, a `telegram.service`, and one client component.

---

## 4. Build it, step by step

### Step 1 — Create the bot, invent a webhook secret

DM [@BotFather](https://t.me/BotFather) → `/newbot` → you get a token like `7123456789:AAF…`.
Keep the username too; the deep link is built from it.

Telegram does **not** give you a webhook secret — you invent one, register it with Telegram,
and check it on every incoming request.

```bash
TELEGRAM_BOT_TOKEN=7123456789:AAF...
TELEGRAM_BOT_USERNAME=yourapp_bot        # no leading @
TELEGRAM_WEBHOOK_SECRET=$(openssl rand -hex 32)
API_ORIGIN=https://api.yourapp.com       # public https, used to self-register
```

Keep them **optional** in the env schema so the app still boots where Telegram login is off
(`apps/api/src/config/env.ts`):

```ts
TELEGRAM_BOT_TOKEN:      z.string().optional(),
TELEGRAM_BOT_USERNAME:   z.string().optional(),
TELEGRAM_WEBHOOK_SECRET: z.string().optional(),
```

### Step 2 — The one table this needs

```prisma
model TelegramVerification {
  id        String   @id @default(cuid())
  token     String   @unique   // the claim ticket the client polls with
  phone     String?            // null in click-to-login; set = sanity check only
  chatId    String?            // filled at step 4, so step 6 can find this row
  status    String   @default("pending")   // pending | completed
  userId    String?            // set when the contact share succeeds
  createdAt DateTime @default(now())
  expiresAt DateTime

  @@index([token])
  @@index([chatId])
}
```

`User` carries `phone String? @unique`, `telegramId String?` (the chat id, so we can DM the
user later) and `isVerified Boolean`.

> **⚠️ Why `chatId` is on the row**
> Telegram's two webhook calls arrive as **separate updates, and the contact update carries
> no token** — only a chat id. So step 4 must stamp `chatId` onto the row and step 6 looks
> the row up *by chat id*. Miss this and the contact share has nothing to attach to.

### Step 3 — Mint the ticket, hand back a deep link

No auth on this route, no phone required. It writes a row and formats a URL.

```ts
// apps/api/src/controllers/auth.controller.ts
export async function createTelegramVerification(req, res) {
  const { phone } = req.body as { phone?: string };

  const token = crypto.randomBytes(16).toString("hex");    // 128 bits
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);  // 10 minutes

  await prisma.telegramVerification.create({
    data: { token, phone: phone || null, expiresAt },
  });

  const bot = process.env.TELEGRAM_BOT_USERNAME;
  const telegramUrl = `https://t.me/${bot}?start=verify_${token}`;

  res.json({ success: true, data: { token, telegramUrl } });
}
```

`?start=` is Telegram's built-in deep-link parameter: whatever you put there is delivered to
the bot as the message text `"/start verify_<token>"`. It caps at 64 URL-safe characters — a
32-char hex token fits comfortably.

### Step 4 — Take the webhook, and fail closed

This route is public on the internet. The **only** thing between it and a forged
"this user verified" is the secret header, so a missing config must mean closed, never open.

```ts
// apps/api/src/routes/v1/telegram.routes.ts
router.post("/webhook", async (req, res) => {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  const provided = req.header("x-telegram-bot-api-secret-token");

  // No secret configured → reject EVERYTHING. Fail closed.
  if (!expected || !provided || provided !== expected) {
    res.status(401).json({ ok: false });
    return;
  }

  try {
    await handleTelegramWebhook(req.body);
  } catch {
    // swallow: never let an exception make Telegram redeliver forever
  }
  res.json({ ok: true });   // always 200
});
```

Register it at boot rather than curling `setWebhook` by hand. `setWebhook` is idempotent; the
guards are what stop a laptop from stealing production's webhook:

```ts
// apps/api/src/services/telegram.service.ts
export async function registerTelegramWebhook() {
  const botToken = process.env.TELEGRAM_BOT_TOKEN || "";
  const secret   = process.env.TELEGRAM_WEBHOOK_SECRET || "";
  const origin   = process.env.API_ORIGIN || "";

  if (!botToken || !secret) return;                                  // feature off
  if (!origin.startsWith("https://") || origin.includes("localhost")) return;

  await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: `${origin.replace(/\/$/, "")}/api/v1/telegram/webhook`,
      secret_token: secret,
      allowed_updates: ["message"],     // don't get spammed with edits/reactions
    }),
  });
}
```

> **⚠️ The bug this replaced**
> Login broke twice — silently — because a webhook had been registered by hand with a secret
> that no longer matched env. Telegram kept 401-ing, users stared at a spinner, and nothing
> reached our logs because the requests never got past the guard. Self-registering every boot
> makes the secret and the registration **impossible to drift apart.**

### Step 5 — Handle `/start`: bind the chat, ask for the contact

The `request_contact` keyboard is what yields a phone number. Telegram renders it as a
button; tapping it sends a `contact` object the user consented to. There is no silent path.

```ts
// apps/api/src/services/telegram.service.ts
export async function handleTelegramWebhook(update: any) {
  const message = update.message;
  if (!message) return;
  const chatId = String(message.chat.id);
  const text = message.text || "";

  if (text.startsWith("/start verify_")) {
    const token = text.replace("/start verify_", "").trim();
    if (!token) return;

    const record = await prisma.telegramVerification.findUnique({ where: { token } });

    if (!record || record.expiresAt < new Date()) {
      await sendTelegramMessage(chatId, "This link has expired. Try again from the website.");
      return;
    }
    if (record.status === "completed") {
      await sendTelegramMessage(chatId, "This verification was already completed.");
      return;
    }

    // ← the critical line: bind this chat to this pending row
    await prisma.telegramVerification.update({
      where: { id: record.id },
      data: { chatId },
    });

    await sendTelegramMessage(chatId, "Please share your phone number to verify your account.", {
      keyboard: [[{ text: "Share Phone Number", request_contact: true }]],
      one_time_keyboard: true,
      resize_keyboard: true,
    });
    return;
  }

  // …plain /start, /help, /stats fall through to the normal bot menu
}
```

### Step 6 — Handle the contact: normalize, upsert, complete

Where an account comes into existence. Everything here runs on our server with data from
Telegram's — no client input is involved at all.

```ts
if (message.contact) {
  const phone = normalizePhone(message.contact.phone_number || "");

  // Find the pending row this chat was bound to in step 5
  const record = await prisma.telegramVerification.findFirst({
    where: { chatId, status: "pending", expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!record) {
    await sendTelegramMessage(chatId, "No pending verification. Start again from the website.");
    return;
  }

  // Click-to-login: record.phone is null → trust what Telegram sent.
  // Legacy flow: a phone was typed first → it must match.
  let authoritativePhone = phone;
  if (record.phone) {
    const expected = normalizePhone(record.phone);
    if (phone !== expected) {
      await sendTelegramMessage(chatId, `Phone mismatch. Expected ${expected}, got ${phone}.`);
      return;
    }
    authoritativePhone = expected;
  }

  let user = await prisma.user.findUnique({ where: { phone: authoritativePhone } });
  user = user
    ? await prisma.user.update({ where: { id: user.id },
        data: { isVerified: true, telegramId: chatId } })
    : await prisma.user.create({
        data: { phone: authoritativePhone, isVerified: true, telegramId: chatId } });

  await prisma.telegramVerification.update({
    where: { id: record.id },
    data: { status: "completed", userId: user.id },
  });

  await sendTelegramMessage(chatId,
    "✅ Verified! Switch back to the tab you came from — you're already logged in.",
    { remove_keyboard: true });
  return;
}
```

Normalizing matters more than it looks: Telegram hands you the number in whatever shape the
SIM registered it, and two shapes of one number means two accounts for one human.

Set the two constants to your market and the rest holds — Telegram may send `"0912345678"`,
`"912345678"`, `"+CC912345678"` or `"CC 912 345 678"` for the same person.

```ts
const DIAL_CODE  = "XX";   // your country's dialing code, e.g. "44", "234", "62"
const LOCAL_LEN  = 9;      // digits in a local number, excluding a leading trunk "0"

function normalizePhone(raw: string): string {
  let digits = raw.replace(/\D/g, "");

  // trunk-prefixed local form: "0" + LOCAL_LEN digits → strip the 0, prepend the code
  if (digits.startsWith("0") && digits.length === LOCAL_LEN + 1) {
    digits = DIAL_CODE + digits.slice(1);
  }
  // bare local form: exactly LOCAL_LEN digits, no code at all
  if (digits.length === LOCAL_LEN) {
    digits = DIAL_CODE + digits;
  }

  return "+" + digits;   // one canonical shape: +<DIAL_CODE><local>
}
```

If your market has several mobile prefixes or variable-length numbers, reach for
[libphonenumber-js](https://www.npmjs.com/package/libphonenumber-js) instead of hand-rolling —
the point is only that you normalize *before* any `findUnique` or `create`.

Storing `chatId` as `user.telegramId` here is what later powers order/message/review DMs —
a second product for free off the same login.

### Step 7 — The poll endpoint: mint the session, destroy the ticket

Returns `{ status: "pending" }` cheaply until the webhook has done its work. Once it has,
this is an ordinary login.

```ts
// apps/api/src/controllers/auth.controller.ts
export async function checkTelegramVerification(req, res) {
  const { token } = req.params;

  const record = await prisma.telegramVerification.findUnique({ where: { token } });
  if (!record) throw new AppError(404, "NOT_FOUND", "Verification not found");
  if (record.expiresAt < new Date()) throw new AppError(410, "EXPIRED", "Verification expired");

  if (record.status !== "completed" || !record.userId) {
    return res.json({ success: true, data: { status: "pending" } });
  }

  const user = await prisma.user.findUnique({ where: { id: record.userId } });
  if (!user) throw new AppError(404, "NOT_FOUND", "User not found");
  if (user.isBanned) throw new AppError(403, "USER_BANNED", "Your account has been suspended");

  const payload = { sub: user.id, phone: user.phone, isAdmin: user.isAdmin };
  const accessToken  = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  await prisma.refreshToken.create({
    data: {
      token: crypto.createHash("sha256").update(refreshToken).digest("hex"),  // store the HASH
      userId: user.id,
      expiresAt: new Date(Date.now() + JWT_REFRESH_EXPIRY_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } });
  await prisma.telegramVerification.delete({ where: { id: record.id } });   // single use

  res.json({ success: true, data: { status: "completed",
    tokens: { accessToken, refreshToken }, user: publicUser(user) } });
}
```

Two details that are cheap to add and expensive to omit:

- **Deleting the row makes the ticket single-use.** A token replayed a second later gets 404,
  not a second session.
- **The ban check has to live here too.** If it only guards the OTP path, Telegram login is a
  quiet back door for suspended accounts.

Also: refresh tokens get a unique `jti` when signed (`apps/api/src/utils/jwt.ts`). Without it,
two tokens minted for the same user in the same second are byte-identical and their hashes
collide on the `RefreshToken.token` unique constraint.

### Step 8 — Web client: open a tab, poll every 3 seconds

```tsx
// apps/web/app/[locale]/(auth)/login/page.tsx — abridged
async function handleTelegramVerify() {
  const res = await api.post("/auth/telegram/start", {});   // no phone
  const { token, telegramUrl } = res.data;

  setWaitingTelegram(true);
  pollStartRef.current = Date.now();
  window.open(telegramUrl, "_blank");

  pollRef.current = setInterval(async () => {
    if (Date.now() - pollStartRef.current > 10 * 60 * 1000) {   // match server expiry
      stopPolling();
      setError(t("telegramExpired"));
      return;
    }
    try {
      const check = await api.get(`/auth/telegram/check/${token}`);
      if (check.data.status === "completed") {
        stopPolling();
        setAuth(check.data.tokens.accessToken, check.data.tokens.refreshToken, check.data.user);
        router.push(consumeReturnPath() ?? "/");
      }
    } catch (err: any) {
      if (err?.status === 410) { stopPolling(); setError(t("telegramExpired")); }
    }
  }, 3000);
}
```

While `waitingTelegram` is true the form is replaced by three things: a spinner saying we're
waiting for Telegram, a visible **Open Telegram** link (popup blockers eat `window.open` —
this is the escape hatch), and a Cancel that clears the interval. Clear it on unmount too, or
a stale component keeps polling a dead token.

The button itself renders only when the server reports the provider as configured — a button
into a dead flow is worse than no button:

```ts
// apps/api/src/auth/passport.ts
export function getConfiguredProviders() {
  const providers = [];
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) providers.push("google");
  // Telegram needs the bot token AND a username for the start link
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_BOT_USERNAME) providers.push("telegram");
  return providers;
}
// GET /auth/providers → { providers: ["google", "telegram"] }
```

### Step 9 — Native client: same flow, plus the one thing that breaks it

Opening Telegram **backgrounds the app, which pauses JS timers.** A plain `setInterval` stops
firing and the user returns to a spinner that never resolves. The fix is to also re-check the
instant the app comes back to the foreground.

```ts
// apps/mobile/hooks/use-telegram-auth.ts — abridged
async function poll(token: string) {
  polling.current = true;
  const deadline = Date.now() + 10 * 60 * 1000;

  // This is what makes returning from Telegram feel like an instant redirect.
  const onAppState = (state: AppStateStatus) => {
    if (state === "active" && polling.current) void checkOnce(token);
  };
  appStateSub.current = AppState.addEventListener("change", onAppState);

  while (polling.current && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 3000));
    if (!polling.current) return;
    if (await checkOnce(token)) return;      // fires onSuccess + tears down
  }
}

async function start() {
  const res  = await fetch(`${API_URL}/auth/telegram/start`, { method: "POST",
    headers: { "Content-Type": "application/json" }, body: "{}" });
  const json = await res.json();
  await Linking.openURL(json.data.telegramUrl);   // hands off to the Telegram app
  poll(json.data.token);
}
```

Because it is only a deep link plus `fetch`, this needs **no native module and no redirect-URI
registration** — unlike Google or Facebook sign-in it runs in Expo Go unchanged. That is why
it was the first working social login in our app.

---

## 5. Testing before you have a public server

Telegram only calls an `https` URL it can reach, so localhost needs a tunnel.

```bash
# 1. tunnel the API
ngrok http 4000                     # → https://abc123.ngrok-free.app

# 2. point the bot at it (or set API_ORIGIN and let boot do it)
curl "https://api.telegram.org/bot$BOT_TOKEN/setWebhook" \
  -d "url=https://abc123.ngrok-free.app/api/v1/telegram/webhook" \
  -d "secret_token=$TELEGRAM_WEBHOOK_SECRET" \
  -d 'allowed_updates=["message"]'

# 3. the single most useful debugging command — shows last_error_message
curl "https://api.telegram.org/bot$BOT_TOKEN/getWebhookInfo"
```

`getWebhookInfo` is where every failure surfaces: a wrong URL, a dead tunnel, a 401 from a
mismatched secret, or a climbing `pending_update_count` meaning the handler is throwing.
**Check it first, always.**

> **⚠️ One bot, one webhook**
> A bot has exactly one webhook URL. The moment a teammate points the same bot at *their*
> tunnel, production login stops working. Make a second bot for development — thirty seconds
> in BotFather, and it is the difference between a quiet afternoon and a confusing outage.

---

## 6. Ship checklist

- [ ] Webhook **fails closed** — no secret configured means reject, not accept
- [ ] Webhook always answers `200`, even on internal errors, so Telegram stops redelivering
- [ ] Token is `crypto.randomBytes(16)` or stronger — never a sequential id or a reused uuid
- [ ] Ticket expires server-side (10 min) **and** the client stops polling at the same deadline
- [ ] Ticket is deleted once redeemed → single use
- [ ] Ban/suspension check runs on this path, not only on the OTP path
- [ ] Phone normalized to one canonical shape before any `findUnique` / `create`
- [ ] Refresh tokens stored as SHA-256 hashes, with a unique `jti` in the signed payload
- [ ] Env read **at call time** (`process.env.X` inside the function), not captured at import — hosts inject vars after process start
- [ ] Login button hidden unless the server reports the provider configured
- [ ] Separate bot for development; `getWebhookInfo` checked after any deploy touching this

---

## 7. Limits — where this flow does not fit

- **Telegram must be installed.** Near-universal in some markets, rare in others — check
  yours before betting on it. Keep phone-OTP (and Google/Apple) alongside it: this should be
  one button among several, not the only door.
- **Polling is not elegant.** Up to 200 cheap indexed reads per login attempt. Fine at our
  scale; if it stops being fine, the row already exists to push over a socket instead.
- **The user must tap a button in Telegram.** You cannot read a phone without consent, and
  shouldn't want to. Expect some drop-off between deep link and contact share — which is why
  the visible "Open Telegram" fallback link matters.
- **App Store guideline 4.8.** Offering Telegram sign-in on iOS counts as third-party login,
  which obliges Sign in with Apple too (`POST /auth/apple/native`, `appleNative`). Keeping
  **every** auth path returning an identical `{ isNew, tokens, user }` shape is what made that
  cheap to add — the client's `setAuth` never has to care which door someone came through.

---

## Related reading

- [Telegram Bot API — `setWebhook`](https://core.telegram.org/bots/api#setwebhook)
- [Deep linking with `?start=`](https://core.telegram.org/bots/features#deep-linking)
- [`KeyboardButton.request_contact`](https://core.telegram.org/bots/api#keyboardbutton)
- [Login Widget + hash verification](https://core.telegram.org/widgets/login) — the other route, for comparison

---

*If you build this and hit something not covered here, open an issue — it belongs in this doc.*
