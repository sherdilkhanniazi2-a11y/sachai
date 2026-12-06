// Netlify Function: POST /.netlify/functions/admin-login
// Logs Sherdil in as admin — SERVER-SIDE ONLY, no client-side passcode.
// Two ways in (either one works):
//  1) { token } — the SACH_AI_ADMIN_TOKEN secret, set in Netlify env vars only.
//     It is compared with a timing-safe check and NEVER sent back, logged,
//     or stored in the browser. Success returns a 12-hour signed session
//     token (HMAC, see lib/admin-auth.js) kept in sessionStorage.
//  2) { supabaseAccessToken } — a Supabase Auth login token. The Function
//     verifies it against Supabase and only accepts it if the user's email
//     matches ADMIN_EMAIL (also a server-only env var). Needs SUPABASE_URL +
//     SUPABASE_ANON_KEY + ADMIN_EMAIL set in Netlify.
// If neither is configured, returns 503 with setup instructions — never a
// fake success, and never a default password.

import {
  corsHeaders, parseJsonBody, clientIp, timingSafeEqualStr,
  mintSessionToken, makeRateLimiter, verifySupabaseUser
} from './lib/admin-auth.js'

const loginLimited = makeRateLimiter(10, 15 * 60 * 1000) // 10 tries / 15 min / IP

export async function handler(event) {
  const headers = corsHeaders()
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'POST only' }) }
  }
  const ip = clientIp(event)
  if (loginLimited(ip)) {
    return { statusCode: 429, headers, body: JSON.stringify({ error: 'Bohat zyada koshishein — 15 minute baad dobara try karo.' }) }
  }

  const body = parseJsonBody(event)
  const adminToken = process.env.SACH_AI_ADMIN_TOKEN

  // Path 1: server-side admin token (works today, no Supabase needed).
  if (body.token && typeof body.token === 'string') {
    if (!adminToken) {
      return { statusCode: 503, headers, body: JSON.stringify({ error: 'Admin abhi set nahi hai — Netlify mein SACH_AI_ADMIN_TOKEN set karo. (docs/ADMIN_SETUP.md dekho)' }) }
    }
    if (!timingSafeEqualStr(body.token, adminToken)) {
      return { statusCode: 401, headers, body: JSON.stringify({ error: 'Token ghalat hai.' }) }
    }
    const sessionToken = mintSessionToken(adminToken)
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, sessionToken, expiresInHours: 12, method: 'admin-token' }) }
  }

  // Path 2: Supabase Auth — only the ADMIN_EMAIL user may log in as admin.
  if (body.supabaseAccessToken && typeof body.supabaseAccessToken === 'string') {
    const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase()
    if (!adminEmail) {
      return { statusCode: 503, headers, body: JSON.stringify({ error: 'Supabase admin abhi set nahi hai — Netlify mein ADMIN_EMAIL set karo.' }) }
    }
    if (!adminToken) {
      return { statusCode: 503, headers, body: JSON.stringify({ error: 'Admin abhi set nahi hai — Netlify mein SACH_AI_ADMIN_TOKEN set karo (session sign karne ke liye chahiye).' }) }
    }
    const user = await verifySupabaseUser(body.supabaseAccessToken)
    if (!user.ok) {
      return { statusCode: 401, headers, body: JSON.stringify({ error: 'Supabase login verify nahi hua: ' + user.error }) }
    }
    if (String(user.email || '').toLowerCase() !== adminEmail) {
      return { statusCode: 403, headers, body: JSON.stringify({ error: 'Ye email admin nahi hai.' }) }
    }
    const sessionToken = mintSessionToken(adminToken)
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, sessionToken, expiresInHours: 12, method: 'supabase', email: user.email }) }
  }

  return { statusCode: 400, headers, body: JSON.stringify({ error: 'Token ya Supabase login bhejo.' }) }
}
