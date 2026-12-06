// Frontend client for the server-side admin flow.
// The browser NEVER checks a passcode and NEVER approves a payment by
// itself. It only (1) sends the admin token to /.netlify/functions/admin-login
// and keeps the returned 12h session token in sessionStorage, (2) sends
// approval decisions to admin-approve with that session, and (3) sends a
// customer's approval code to verify-approval. The server decides every time.

const SESSION_KEY = 'sachai_admin_session'

async function callFn(name, body, sessionToken) {
  const res = await fetch(`/.netlify/functions/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
    },
    body: JSON.stringify(body || {})
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Server error (${res.status})`)
  return data
}

export function getAdminSession() {
  try { return sessionStorage.getItem(SESSION_KEY) || '' } catch { return '' }
}
export function isServerAdmin() { return Boolean(getAdminSession()) }

export async function adminLoginWithToken(token) {
  const data = await callFn('admin-login', { token })
  try { sessionStorage.setItem(SESSION_KEY, data.sessionToken) } catch { /* ignore */ }
  return data
}

export function adminLogout() {
  try { sessionStorage.removeItem(SESSION_KEY) } catch { /* ignore */ }
}

export async function adminApprove({ txnId, senderNumber, plan, action }) {
  const data = await callFn('admin-approve', { sessionToken: getAdminSession(), txnId, senderNumber, plan, action })
  return data // { ok, action, approvalCode?, codeExpiresInDays, supabaseRecorded }
}

export async function fetchServerPending() {
  const session = getAdminSession()
  if (!session) return { configured: false, payments: [] }
  const res = await fetch(`/.netlify/functions/admin-payments?sessionToken=${encodeURIComponent(session)}`)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Server error (${res.status})`)
  return data
}

// Customer: verify the approval code Sherdil sent on WhatsApp, then the
// caller activates the plan locally via setSubscription (store.js).
export async function verifyApprovalCode(code, { txnId, senderNumber } = {}) {
  const data = await callFn('verify-approval', { code, txnId, senderNumber })
  return data // { ok, plan, txnId, senderNumber, expiresAt }
}
