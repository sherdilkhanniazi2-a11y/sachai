// Shared server-side admin helpers for SachAI Netlify Functions.
// SECURITY: everything secret lives ONLY in Netlify env vars (process.env)
// and is NEVER in frontend code, NEVER in a VITE_ variable, NEVER in the repo.
// - SACH_AI_ADMIN_TOKEN : long random secret, set in Netlify only. It is the
//   HMAC key that signs admin session tokens AND customer approval codes.
// - ADMIN_EMAIL         : (optional, Supabase path) the one email allowed to
//   approve. Checked server-side only.
// - SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY : (optional) persistent record
//   of approvals. Service-role key is server-only — never the anon key here.

import crypto from 'node:crypto'

export const ALLOWED_ORIGIN = 'https://sachai-75bh.netlify.app'

export function corsHeaders() {
  return { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': ALLOWED_ORIGIN, Vary: 'Origin' }
}

export function parseJsonBody(event) {
  try { return JSON.parse(event.body || '{}') } catch { return {} }
}

export function clientIp(event) {
  return ((event.headers && (event.headers['x-forwarded-for'] || event.headers['client-ip'])) || 'unknown')
    .split(',')[0].trim()
}

export const PLANS = { pro: 999, business: 2999 }
export function isValidPlan(plan) { return plan === 'pro' || plan === 'business' }
export function cleanTxn(v) { return String(v || '').trim().slice(0, 64) }
export function cleanSender(v) { return String(v || '').trim().slice(0, 32) }

// --- timing-safe string compare (never `===` for secrets) ---
export function timingSafeEqualStr(a, b) {
  const ab = Buffer.from(String(a || ''), 'utf8')
  const bb = Buffer.from(String(b || ''), 'utf8')
  if (ab.length !== bb.length) return false
  try { return crypto.timingSafeEqual(ab, bb) } catch { return false }
}

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function unb64url(s) {
  const pad = (4 - (s.length % 4)) % 4
  return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(pad), 'base64')
}
function sign(secret, payloadB64) {
  return b64url(crypto.createHmac('sha256', secret).update(payloadB64).digest())
}

// --- admin session token: "ADM1.<payload>.<sig>" ---
// Payload: { role:'admin', iat, exp }. Valid 12 hours. Stored in the admin's
// browser sessionStorage ONLY (never localStorage, never a cookie).
export function mintSessionToken(secret, hours = 12) {
  const now = Date.now()
  const payload = { role: 'admin', iat: now, exp: now + hours * 60 * 60 * 1000 }
  const p = b64url(JSON.stringify(payload))
  return `ADM1.${p}.${sign(secret, p)}`
}

export function verifySessionToken(secret, token) {
  if (!secret || !token || typeof token !== 'string') return { ok: false, error: 'no session' }
  const parts = token.split('.')
  if (parts.length !== 3 || parts[0] !== 'ADM1') return { ok: false, error: 'bad session format' }
  const [, p, sig] = parts
  if (!timingSafeEqualStr(sig, sign(secret, p))) return { ok: false, error: 'bad session signature' }
  let payload
  try { payload = JSON.parse(unb64url(p).toString('utf8')) } catch { return { ok: false, error: 'bad session payload' } }
  if (payload.role !== 'admin') return { ok: false, error: 'not admin' }
  if (!payload.exp || Date.now() > payload.exp) return { ok: false, error: 'session expired — log in again' }
  return { ok: true, expiresAt: new Date(payload.exp).toISOString() }
}

// --- customer approval code: "SA1.<payload>.<sig>" ---
// Payload: { txn, sender, plan, exp }. Valid 30 days. Bound to ONE TxnId +
// ONE sender number, so a code cannot be reused for a different payment.
// The code is minted ONLY by admin-approve.js after a valid admin session.
// Single-use enforcement needs a persistent store (Supabase) — without it,
// the code is still bound to that one payment and expires in 30 days.
export function mintApprovalCode(secret, { txnId, senderNumber, plan }) {
  const now = Date.now()
  const payload = {
    txn: cleanTxn(txnId), sender: cleanSender(senderNumber), plan,
    iat: now, exp: now + 30 * 24 * 60 * 60 * 1000
  }
  const p = b64url(JSON.stringify(payload))
  return `SA1.${p}.${sign(secret, p)}`
}

export function verifyApprovalCode(secret, code) {
  if (!secret || !code || typeof code !== 'string') return { ok: false, error: 'no code' }
  const clean = code.trim()
  const parts = clean.split('.')
  if (parts.length !== 3 || parts[0] !== 'SA1') return { ok: false, error: 'ye code sahi format mein nahi hai' }
  const [, p, sig] = parts
  if (!timingSafeEqualStr(sig, sign(secret, p))) return { ok: false, error: 'ye code ghalat hai' }
  let payload
  try { payload = JSON.parse(unb64url(p).toString('utf8')) } catch { return { ok: false, error: 'ye code parha nahi ja saka' } }
  if (!isValidPlan(payload.plan)) return { ok: false, error: 'code mein plan ghalat hai' }
  if (!payload.exp || Date.now() > payload.exp) return { ok: false, error: 'ye code expire ho gaya hai — Sherdil se naya code mango' }
  return {
    ok: true,
    txnId: payload.txn, senderNumber: payload.sender, plan: payload.plan,
    expiresAt: new Date(payload.exp).toISOString()
  }
}

// --- tiny in-memory rate limiter (per Function instance; resets on cold start) ---
export function makeRateLimiter(limit, windowMs) {
  const map = new Map() // ip -> { count, resetAt }
  return function limited(ip) {
    const now = Date.now()
    const rec = map.get(ip)
    if (!rec || now > rec.resetAt) { map.set(ip, { count: 1, resetAt: now + windowMs }); return false }
    rec.count++
    return rec.count > limit
  }
}

// --- optional Supabase record (server-side only, REST — no SDK needed) ---
// If SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set, an approval is also
// written to the `payments` table (see supabase/schema.sql). If Supabase is
// not configured, or the write fails, the caller falls back to the signed
// approval code — the admin is never blocked by a missing table.
export async function recordApprovalInSupabase({ txnId, senderNumber, plan, action }) {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return { recorded: false, reason: 'supabase not configured' }
  try {
    const res = await fetch(`${String(url).replace(/\/$/, '')}/rest/v1/payments`, {
      method: 'POST',
      headers: {
        apikey: key, Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates'
      },
      body: JSON.stringify({
        txn_id: cleanTxn(txnId), sender_number: cleanSender(senderNumber),
        plan, status: action === 'approved' ? 'approved' : 'rejected',
        method: 'JazzCash', updated_at: new Date().toISOString()
      }),
      signal: AbortSignal.timeout(10000)
    })
    if (!res.ok) {
      const t = (await res.text().catch(() => '')).slice(0, 200)
      return { recorded: false, reason: `supabase ${res.status}: ${t}` }
    }
    return { recorded: true }
  } catch (e) {
    return { recorded: false, reason: 'supabase fetch failed: ' + String(e && e.message ? e.message : e).slice(0, 120) }
  }
}

// Fetch pending payments from Supabase (admin only). Returns [] when not configured.
export async function listPendingFromSupabase() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return { configured: false, payments: [] }
  try {
    const res = await fetch(
      `${String(url).replace(/\/$/, '')}/rest/v1/payments?status=eq.pending&order=created_at.desc&limit=50`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(10000)
      }
    )
    if (!res.ok) return { configured: true, payments: [], error: 'supabase ' + res.status }
    const rows = await res.json()
    return {
      configured: true,
      payments: (rows || []).map((r) => ({
        id: r.txn_id || r.id, plan: r.plan, method: r.method || 'JazzCash',
        senderNumber: r.sender_number, txnId: r.txn_id, status: r.status, createdAt: r.created_at
      }))
    }
  } catch (e) {
    return { configured: true, payments: [], error: String(e && e.message ? e.message : e).slice(0, 120) }
  }
}

// Verify a Supabase user access token server-side (GoTrue /auth/v1/user).
// Returns { ok, email, id } — the token itself is never stored or logged.
export async function verifySupabaseUser(accessToken) {
  const url = process.env.SUPABASE_URL
  const anon = process.env.SUPABASE_ANON_KEY
  if (!url || !anon || !accessToken) return { ok: false, error: 'supabase auth not configured' }
  try {
    const res = await fetch(`${String(url).replace(/\/$/, '')}/auth/v1/user`, {
      headers: { apikey: anon, Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10000)
    })
    if (!res.ok) return { ok: false, error: 'supabase token invalid' }
    const user = await res.json()
    return { ok: true, email: user.email || '', id: user.id || '' }
  } catch (e) {
    return { ok: false, error: String(e && e.message ? e.message : e).slice(0, 120) }
  }
}
