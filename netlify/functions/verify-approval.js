// Netlify Function: POST /.netlify/functions/verify-approval
// Customer side: activates Pro from the approval code Sherdil sent on WhatsApp.
// Body: { code, txnId?, senderNumber? }
// - Verifies the HMAC signature + 30-day expiry server-side. A forged or
//   expired code is rejected here; the browser never decides by itself.
// - If txnId / senderNumber are also sent, they must match the code — so a
//   code cannot be pasted onto a different payment.
// - On success the frontend activates the plan locally (setSubscription).
//   Honest limit: without Supabase this code is not single-use in a
//   database — it is bound to one TxnId + one sender and expires in 30 days.
//   With Supabase configured, the approval is also recorded there (see
//   admin-approve.js) and a future version can mark codes used.

import {
  corsHeaders, parseJsonBody, verifyApprovalCode, cleanTxn, cleanSender
} from './lib/admin-auth.js'

export async function handler(event) {
  const headers = corsHeaders()
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'POST only' }) }
  }
  const adminToken = process.env.SACH_AI_ADMIN_TOKEN
  if (!adminToken) {
    return { statusCode: 503, headers, body: JSON.stringify({ error: 'Approval abhi set nahi hai — admin ko Netlify mein SACH_AI_ADMIN_TOKEN set karna hai.' }) }
  }
  const body = parseJsonBody(event)
  const v = verifyApprovalCode(adminToken, body.code)
  if (!v.ok) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: v.error }) }
  }
  // If the customer also sent their own payment details, they must match.
  if (body.txnId && cleanTxn(body.txnId) !== v.txnId) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Ye code is TxnId ka nahi hai.' }) }
  }
  if (body.senderNumber && cleanSender(body.senderNumber) !== v.senderNumber) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Ye code is number ka nahi hai.' }) }
  }
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ ok: true, plan: v.plan, txnId: v.txnId, senderNumber: v.senderNumber, expiresAt: v.expiresAt })
  }
}
