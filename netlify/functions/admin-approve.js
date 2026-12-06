// Netlify Function: POST /.netlify/functions/admin-approve
// The ONLY place that can approve a JazzCash payment.
// Body: { sessionToken, txnId, senderNumber, plan: 'pro'|'business',
//         action: 'approve'|'reject' }
// - sessionToken is verified server-side (HMAC, 12h expiry). Without a
//   valid admin session this always returns 401 — the browser can never
//   approve itself, unlike the old localStorage admin.
// - On approve it ALSO records the decision in Supabase when configured
//   (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY), and ALWAYS returns a signed
//   approval code (SA1....). Sherdil sends that code to the customer on
//   WhatsApp; the customer pastes it in the Payments page and
//   verify-approval.js activates Pro on their own device. This is what
//   makes approval work across devices with no database yet.
// - On reject it records the rejection in Supabase when configured and
//   returns no code.

import {
  corsHeaders, parseJsonBody, clientIp, isValidPlan, cleanTxn, cleanSender,
  verifySessionToken, mintApprovalCode, recordApprovalInSupabase
} from './lib/admin-auth.js'

export async function handler(event) {
  const headers = corsHeaders()
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'POST only' }) }
  }

  const adminToken = process.env.SACH_AI_ADMIN_TOKEN
  if (!adminToken) {
    return { statusCode: 503, headers, body: JSON.stringify({ error: 'Admin abhi set nahi hai — Netlify mein SACH_AI_ADMIN_TOKEN set karo. (docs/ADMIN_SETUP.md dekho)' }) }
  }

  const body = parseJsonBody(event)
  const session = verifySessionToken(adminToken, body.sessionToken)
  if (!session.ok) {
    return { statusCode: 401, headers, body: JSON.stringify({ error: 'Admin session khatam ya ghalat hai — dobara log in karo. (' + session.error + ')' }) }
  }

  const txnId = cleanTxn(body.txnId)
  const senderNumber = cleanSender(body.senderNumber)
  const plan = body.plan
  const action = body.action === 'reject' ? 'reject' : 'approve'

  if (action === 'approve') {
    if (!isValidPlan(plan)) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Plan pro ya business hona chahiye.' }) }
    }
    if (!txnId || !senderNumber) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'TxnId aur sender number dono likho.' }) }
    }
  } else if (!txnId) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Reject karne ke liye TxnId likho.' }) }
  }

  // Best-effort persistent record (does not block the approval code).
  const supabase = await recordApprovalInSupabase({ txnId, senderNumber, plan: plan || 'pro', action })
  if (!supabase.recorded) {
    console.warn('SachAI admin-approve: supabase record skipped —', supabase.reason)
  }

  if (action === 'reject') {
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, action: 'rejected', txnId, supabaseRecorded: supabase.recorded }) }
  }

  const approvalCode = mintApprovalCode(adminToken, { txnId, senderNumber, plan })
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({
      ok: true, action: 'approved', txnId, senderNumber, plan,
      approvalCode, codeExpiresInDays: 30,
      supabaseRecorded: supabase.recorded,
      note: 'Ye code customer ko WhatsApp par bhejo — customer isay Payments page par daal kar Pro on karega.'
    })
  }
}
