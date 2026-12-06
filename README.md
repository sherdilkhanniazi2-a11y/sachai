# SachAI (VeriCheck PK)

AI-powered fact-checking, scam-link and fake-news detection for Pakistan and the world.
Paste a WhatsApp forward, a suspicious link or a screenshot — get a Trust Score (0–100%),
a verdict (VERIFIED TRUE / FAKE-SCAM / MISLEADING / UNVERIFIED), evidence with clickable
official sources, and a WhatsApp share button.

## What works with ZERO keys (right now)

- Full heuristic verification engine (`src/lib/engine.js`): URL/phishing scanner
  (HTTPS, suspicious TLDs, punycode, IP hosts, shorteners, scam keywords, subdomains),
  English + Urdu + Roman Urdu scam-pattern detection, and a known-facts database
  (`src/lib/knownFacts.js`, 14 facts with official sources: BISP, SBP, PTA, NADRA, FBR, FIA, WHO…).
- OCR screenshot reading in the browser (tesseract.js, English + Urdu).
- Free tier: 3 checks/day (localStorage), history, dashboard, pricing.
- Manual JazzCash / EasyPaisa payments with receipt upload + **server-side
  admin approval** (Dec 2026): the admin logs in with a server-only token
  (`SACH_AI_ADMIN_TOKEN`, Netlify env var), approves by TxnId, and the server
  mints a signed approval code that the customer pastes on the Payments page
  to activate Pro. No client-side passcode exists anywhere. Full setup:
  `docs/ADMIN_SETUP.md`. Supabase (optional Stage 2) adds a persistent
  payments record — schema in `supabase/schema.sql`.
- English / Urdu toggle with full RTL.
- Local email auth (demo-grade hash, localStorage). Google sign-in is honestly labelled
  as needing Supabase config — it is NOT faked.

## What needs keys (optional upgrades)

| Key | Effect |
|---|---|
| `GEMINI_API_KEY` | Netlify function adds a Gemini (gemini-2.0-flash) LLM verdict, merged into the score. Method label changes from "Heuristic + URL scan" to "Gemini LLM + Heuristic". |
| `TAVILY_API_KEY` | Live web search sources added to the report. |
| `OPENAI_API_KEY` | Reserved for a future OpenAI path (not wired yet — Gemini is the active LLM). |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` + `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | Cloud auth + history (code path is a status flag today; localStorage fallback remains the working store). |
| `SUPABASE_SERVICE_ROLE_KEY` | ⚠️ SERVER-ONLY. Lets the admin Functions record approvals in Supabase. Never a `VITE_` var, never in code. |
| `SACH_AI_ADMIN_TOKEN` | ⚠️ SERVER-ONLY. The admin login token — set in Netlify env vars, 32+ random chars. The Functions check it with a timing-safe compare and sign 12h admin sessions + approval codes with it. |
| `ADMIN_EMAIL` | (Optional, Supabase path) The one email allowed to log in as admin via Supabase Auth. Checked server-side only. |
| `STRIPE_SECRET_KEY` / `STRIPE_PUBLISHABLE_KEY` / `VITE_STRIPE_PUBLISHABLE_KEY` | Real card checkout via the `create-checkout` Netlify function. Without it the function returns a clear 503 and the UI shows the JazzCash/EasyPaisa fallback. |
| `JAZZCASH_NUMBER` / `EASYPAISA_NUMBER` (+ `VITE_` versions) | Numbers shown on the Payments page. Blank = "not configured yet". |

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173 (uses the local engine; /api/* needs Netlify)
npm run build      # production build -> dist/
npm run preview    # serve the production build
```

For Netlify Functions locally: `npx netlify dev` (requires Netlify CLI).

## Deploy to Netlify

1. Push this repo to GitHub.
2. Netlify → Add new site → Import from Git → pick the repo.
3. Build command: `npm run build` · Publish directory: `dist` · Functions: `netlify/functions`
   (all already set in `netlify.toml`).
4. Site settings → Environment variables → paste the keys from `.env.example`.
5. Deploy. The SPA redirect in `netlify.toml` makes hash routes (`#/dashboard` etc.) work.

## Honest limitations

- The heuristic engine is pattern + fact matching, not a human fact-checker. A score of
  80+ means "matched credible sources, no scam signals found" — not a guarantee.
- Admin approval is server-side (Dec 2026), but the *payment record* is still
  localStorage on each device until Supabase is connected: the approval code is
  what crosses devices (via WhatsApp), and it is bound to one TxnId + one sender
  number and expires in 30 days. Without Supabase the code is not single-use in
  a database. With Supabase (`supabase/schema.sql` + service-role key) approvals
  are also recorded persistently and pending payments list in the AdminPanel.
- Receipt images still live in the customer's localStorage (and are shown to the
  admin only on that same device); until Supabase Storage is added, the admin
  checks receipts via the customer's WhatsApp screenshot.
- Admin data, users, payments and alerts otherwise live in the browser's
  localStorage in this version. Never re-enable admin with a client-side passcode.
- Google sign-in, Supabase cloud sync and Stripe are wired behind env vars and clearly
  labelled in the UI when unconfigured — nothing is faked as live.
- OCR needs a reasonably clear screenshot; handwriting and very low-resolution images fail gracefully.

## Project structure

```
src/lib/engine.js        verification engine (shared frontend + function)
src/lib/knownFacts.js    14 verified facts with official sources
src/lib/store.js         localStorage auth/history/credits/subscription/admin
src/lib/i18n.js          English + Urdu strings
src/components/         Checker, Report, Pricing, Alerts, AuthModal, Dashboard, AdminPanel, PaymentsPage
netlify/functions/       verify.js (engine + Gemini + Tavily + URL fetch + rate limit)
                         create-checkout.js (Stripe Checkout sessions)
                         admin-login.js / admin-approve.js / verify-approval.js / admin-payments.js
                           (server-side admin: token login, signed approval codes, pending list)
                         lib/admin-auth.js (shared: HMAC session + approval-code signing, CORS, Supabase REST)
supabase/schema.sql      payments + subscriptions tables + RLS (optional Stage 2)
docs/ADMIN_SETUP.md      step-by-step admin setup for Sherdil (Netlify token + Supabase)
```
