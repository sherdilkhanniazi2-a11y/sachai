# SachAI — Server-Side Admin Setup (Sherdil ke liye)

Admin panel ab server par hai. Koi client-side passcode nahi hai — koi bhi
browser se apni payment approve nahi kar sakta.

## Flow (kaise kaam karta hai)

1. Customer JazzCash se payment bhejta hai, Payments page par receipt + TxnId submit karta hai.
2. Sherdil `#/sachai-admin` kholta hai, apna **Admin Token** daal kar log in karta hai
   (token sirf Netlify Function ko jata hai, browser mein save nahi hota).
3. Sherdil sender number + TxnId + plan likh kar **Approve** karta hai.
   Server ek **approval code** deta hai (jaise `SA1.…`).
4. Sherdil wo code customer ko **WhatsApp** par bhejta hai.
5. Customer wo code Payments page ke "Approval Code" box mein daalta hai —
   server code check karta hai, phir us ke phone par Pro on ho jata hai (1 month).

## Step 1 (LAZMI — bina is ke admin nahi chalega): Netlify mein token set karo

1. Ek lamba random token banao — jaise 32+ characters. Apne phone ke password
   manager se banao, ya is site se: `https://www.random.org/strings/` (32 chars).
   **Ye token kisi ko mat bhejo, aur kabhi code / README mein mat likho.**
2. Netlify kholo → site `sachai-75bh` → **Site settings → Environment variables**
   → **Add a variable**:
   - Key: `SACH_AI_ADMIN_TOKEN`
   - Value: wo token jo tum ne banaya (paste karo)
   - Scope: **All scopes** (Builds, Functions, Runtime — sab)
3. **Deploy** dobara karo: Netlify → **Deploys → Trigger deploy → Deploy site**
   (env var tabdeeli ke baad redeploy lazmi hai, warna Function purana token dekhega).
4. `#/sachai-admin` kholo, wo hi token daalo. Login ho jayega (12 ghante ke liye).

Bas — Stage 1 tayyar hai. Supabase ke baghair bhi approve + code wala flow chalega.

## Step 2 (OPTIONAL — baad mein, persistent record ke liye): Supabase

Ye step tab karo jab tumhein payments ka permanent record + AdminPanel mein
pending list chahiye. Bina is ke bhi admin kaam karta hai.

1. `https://supabase.com` → New project banao (free plan). Project ka naam: `sachai`.
   Database password apne paas save karo — ye password yahan kahin nahi likhna.
2. Supabase Dashboard → **SQL Editor → New query** → repo ki file
   `supabase/schema.sql` ka poora text paste karo → **Run**.
3. Supabase Dashboard → **Project Settings → API** se ye 3 cheezein copy karo:
   - Project URL → Netlify env var `SUPABASE_URL`
   - `anon public` key → Netlify env var `SUPABASE_ANON_KEY`
   - `service_role` key → Netlify env var `SUPABASE_SERVICE_ROLE_KEY`
     (⚠️ service_role key SECRET hai — sirf Netlify mein daalo, kabhi frontend /
     GitHub / WhatsApp par mat bhejo.)
4. (Supabase login se admin, optional) Apne email se Supabase Auth mein user
   banao, phir Netlify mein ek aur var set karo:
   - Key: `ADMIN_EMAIL` — Value: tumhara email (jaise `sherdilkhanniazi2@gmail.com`)
   - Us ke baad admin-login Supabase token se bhi ho sakta hai.
5. Phir se **Trigger deploy → Deploy site**.

## Netlify env vars — poori list

| Key | Kahan se | Lazmi? |
|---|---|---|
| `SACH_AI_ADMIN_TOKEN` | Tum khud banao (32+ random chars) | **Haan — Stage 1** |
| `SUPABASE_URL` | Supabase → Settings → API | Nahi — Stage 2 |
| `SUPABASE_ANON_KEY` | Supabase → Settings → API | Nahi — Stage 2 |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API | Nahi — Stage 2 |
| `ADMIN_EMAIL` | Tumhara email | Nahi — Stage 2 (Supabase login) |
| `GEMINI_API_KEY`, `TAVILY_API_KEY` | Pehle se set hain | Pehle se hain |

## Check karne ke liye (deploy ke baad)

1. `#/sachai-admin` — ghalat token daalo → **401 / "Token ghalat hai"** aana chahiye.
2. Sahi token daalo → login ho, approve form dikhe.
3. Fake TxnId `TEST123` + apna number + Pro → Approve karo → **code mile**.
4. Wo code Payments page par daalo → **Pro on** ho jaye.
5. Ghalat code daalo → **reject** ho ("ye code ghalat hai").

## Honest limits (ye abhi bhi sach hain)

- Bina Supabase ke approval code **single-use nahi** hai database mein — lekin
  wo sirf ek TxnId + ek number ke liye valid hai, aur 30 din mein expire ho jata hai.
- Receipt image abhi bhi customer ke phone ki localStorage mein rehti hai —
  admin ko receipt dekhne ke liye customer ka phone / WhatsApp hi zariya hai,
  jab tak Supabase Storage na lage.
- Admin session 12 ghante ka hai, phir dobara login karna hoga.
