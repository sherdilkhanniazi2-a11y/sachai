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
- Manual JazzCash / EasyPaisa payments with receipt upload + admin approval.
  ⚠️ SECURITY: admin approval is currently localStorage-only and NOT
  production-safe — the admin panel is disabled until approval moves to a
  server-side Netlify Function + Supabase Auth (see "Honest limitations").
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
| `STRIPE_SECRET_KEY` / `STRIPE_PUBLISHABLE_KEY` / `VITE_STRIPE_PUBLISHABLE_KEY` | Real card checkout via the `create-checkout` Netlify function. Without it the function returns a clear 503 and the UI shows the JazzCash/EasyPaisa fallback. |
| `ADMIN_PASSCODE` | ⚠️ DO NOT USE in the browser. There is no safe client-side admin passcode — any `VITE_` variable ships in the public JS bundle. Admin approval must be server-side (Netlify Function + Supabase Auth). The admin panel is disabled until then. |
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
- Admin data, users, payments and alerts live in the browser's localStorage in this
  version, so admin approval only affects the device it was done on. Real multi-device
  admin needs Supabase + Stripe webhooks (the function and store are structured for that).
  Until server-side admin exists, the admin panel is DISABLED — do not re-enable it
  with a client-side passcode.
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
```
