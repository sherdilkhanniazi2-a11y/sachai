// Netlify Function: GET /.netlify/functions/admin-payments
// Admin only: lists pending JazzCash payments from Supabase (when configured).
// Query: ?sessionToken=... (also accepts Authorization: Bearer <sessionToken>)
// - Without a valid admin session: 401, always.
// - Without Supabase configured: { configured: false, payments: [] } — the
//   AdminPanel then falls back to the payments stored on that same device,
//   and Sherdil can still approve by typing the TxnId manually (he gets it
//   from JazzCash SMS / WhatsApp).
// - With Supabase: returns the pending rows from the `payments` table.

import {
  corsHeaders, clientIp, verifySessionToken, listPendingFromSupabase
} from './lib/admin-auth.js'

export async function handler(event) {
  const headers = corsHeaders()
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' }
  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'GET only' }) }
  }
  const adminToken = process.env.SACH_AI_ADMIN_TOKEN
  if (!adminToken) {
    return { statusCode: 503, headers, body: JSON.stringify({ error: 'Admin abhi set nahi hai — Netlify mein SACH_AI_ADMIN_TOKEN set karo.' }) }
  }
  const qs = event.queryStringParameters || {}
  const auth = (event.headers && (event.headers.authorization || event.headers.Authorization)) || ''
  const sessionToken = qs.sessionToken || (auth.startsWith('Bearer ') ? auth.slice(7) : '')
  const session = verifySessionToken(adminToken, sessionToken)
  if (!session.ok) {
    return { statusCode: 401, headers, body: JSON.stringify({ error: 'Admin session khatam ya ghalat hai — dobara log in karo. (' + session.error + ')' }) }
  }
  const list = await listPendingFromSupabase()
  return { statusCode: 200, headers, body: JSON.stringify({ ok: true, configured: list.configured, payments: list.payments, error: list.error || null }) }
}
