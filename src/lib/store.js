// SachAI local store — localStorage fallback so the app works with zero keys.
// Supabase (when VITE_SUPABASE_URL is set) can replace this later; nothing here
// pretends to be cloud storage when it is local.

const K = {
  user: 'sachai_user',
  history: 'sachai_history',
  credits: 'sachai_credits',
  sub: 'sachai_subscription',
  alerts: 'sachai_alerts',
  payments: 'sachai_payments',
  admin: 'sachai_admin',
  users: 'sachai_users'
}

export const FREE_DAILY_LIMIT = 3

function read(key, fallback) {
  try {
    const v = localStorage.getItem(key)
    return v ? JSON.parse(v) : fallback
  } catch { return fallback }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage full/blocked */ }
}

// --- tiny hash (NOT real security — demo-grade local auth only) ---
export function hashPassword(pw) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57
  for (let i = 0; i < pw.length; i++) {
    const ch = pw.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (h2 >>> 0).toString(16) + (h1 >>> 0).toString(16)
}

// --- auth ---
export function getCurrentUser() { return read(K.user, null) }
export function signUp(email, password, name) {
  const users = read(K.users, [])
  if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    return { error: 'An account with this email already exists. Please log in.' }
  }
  const user = { id: 'u_' + Date.now(), email, name: name || email.split('@')[0], createdAt: new Date().toISOString() }
  users.push({ ...user, passwordHash: hashPassword(password) })
  write(K.users, users)
  write(K.user, user)
  return { user }
}
export function signIn(email, password) {
  const users = read(K.users, [])
  const found = users.find((u) => u.email.toLowerCase() === email.toLowerCase())
  if (!found || found.passwordHash !== hashPassword(password)) {
    return { error: 'Invalid email or password.' }
  }
  const { passwordHash, ...user } = found
  write(K.user, user)
  return { user }
}
export function signOut() { localStorage.removeItem(K.user) }
export function getAllUsers() { return read(K.users, []).map(({ passwordHash, ...u }) => u) }

// --- credits ---
export function getCredits() {
  const sub = getSubscription()
  if (sub && sub.plan !== 'free' && new Date(sub.expiresAt) > new Date()) {
    return { used: 0, limit: Infinity, plan: sub.plan }
  }
  const today = new Date().toISOString().slice(0, 10)
  const c = read(K.credits, { date: today, used: 0 })
  if (c.date !== today) { write(K.credits, { date: today, used: 0 }); return { used: 0, limit: FREE_DAILY_LIMIT, plan: 'free' } }
  return { used: c.used, limit: FREE_DAILY_LIMIT, plan: 'free' }
}
export function consumeCredit() {
  const c = getCredits()
  if (c.limit === Infinity) return { ok: true }
  if (c.used >= c.limit) return { ok: false, error: 'Daily free limit reached (3/day). Upgrade to Pro for unlimited checks.' }
  const today = new Date().toISOString().slice(0, 10)
  write(K.credits, { date: today, used: c.used + 1 })
  return { ok: true }
}

// --- history ---
export function getHistory() { return read(K.history, []) }
export function addHistory(result) {
  const h = getHistory()
  h.unshift({ id: 'h_' + Date.now(), ...result })
  write(K.history, h.slice(0, 100))
  return h
}
export function clearHistory() { write(K.history, []) }

// --- subscription ---
export function getSubscription() { return read(K.sub, { plan: 'free', expiresAt: null }) }
export function setSubscription(plan, months = 1) {
  const expiresAt = new Date(Date.now() + months * 30 * 24 * 60 * 60 * 1000).toISOString()
  const sub = { plan, startedAt: new Date().toISOString(), expiresAt }
  write(K.sub, sub)
  return sub
}

// --- manual payments (JazzCash / EasyPaisa receipts) ---
export function getPayments() { return read(K.payments, []) }
export function submitPayment({ plan, method, senderNumber, txnId, receiptDataUrl }) {
  const p = getPayments()
  // Reject an exact duplicate transaction ID (same sender + same TxnId) so one
  // receipt cannot be re-submitted to get Pro twice. Returns { error } on dup.
  const cleanTxn = String(txnId || '').trim()
  if (cleanTxn && p.some((x) => String(x.txnId || '').trim() === cleanTxn && String(x.senderNumber || '').trim() === String(senderNumber || '').trim())) {
    return { error: 'Ye transaction ID pehle se submit ho chuki hai.' }
  }
  const rec = { id: 'p_' + Date.now(), plan, method, senderNumber, txnId, receiptDataUrl: receiptDataUrl || null, status: 'pending', createdAt: new Date().toISOString() }
  p.unshift(rec)
  write(K.payments, p)
  return rec
}
export function setPaymentStatus(id, status) {
  // SECURITY (Dec 2026, server-side admin): approving a payment locally
  // must NEVER activate Pro. Pro activates ONLY after the server verifies
  // an approval code (verify-approval.js) — see adminApi.verifyApprovalCode
  // + PaymentsPage. This function now only updates the local status label.
  const p = getPayments().map((x) => (x.id === id ? { ...x, status } : x))
  write(K.payments, p)
  return p
}
// Activate a plan ONLY after the server verified an approval code.
// Callers: PaymentsPage, after adminApi.verifyApprovalCode() returns ok.
export function activateSubscriptionFromServer(plan) {
  if (plan !== 'pro' && plan !== 'business') return null
  return setSubscription(plan, 1)
}
export function getRevenue() {
  const prices = { pro: 999, business: 2999 }
  return getPayments()
    .filter((p) => p.status === 'approved')
    .reduce((sum, p) => sum + (prices[p.plan] || 0), 0)
}

// --- trending scam alerts (admin-published, shown on homepage) ---
export const DEFAULT_ALERTS = [
  { id: 'a1', title: 'BISP 8171 Fake SMS', body: 'BISP ke naam par fake SMS: "Rs 13,500 mil gaye, link par click karo" — asli BISP kabhi link nahi bhejta aur fee nahi mangta. Sirf 8171 ya bisp.gov.pk se check karo.', severity: 'high', date: '2026-12-05' },
  { id: 'a2', title: 'Bank / JazzCash OTP Call', body: '"Aap ka account block ho raha hai, OTP batao" — Bank kabhi OTP ya PIN nahi mangta. Aisi call ko foran band karo aur official helpline par call karo.', severity: 'high', date: '2026-12-05' },
  { id: 'a3', title: 'Job Fee Scam', body: '"Job pakki! Pehle Rs 2,000 fee jama karo" — Asli job kabhi pehle fee nahi mangti. Fee mangne wali job 100% scam hai.', severity: 'high', date: '2026-12-04' },
  { id: 'a4', title: 'Lottery / Prize Scam', body: '"Mubarak! Aap ne Rs 500,000 jeet liye, pehle delivery tax bhejo" — Asli inaam kabhi pehle paisay nahi mangta. FIA Cybercrime ko report karo.', severity: 'medium', date: '2026-12-04' },
  { id: 'a5', title: 'Crypto Doubling Scam', body: '"Bitcoin double kar do, paisay 2x wapas milenge" — Ye 100% scam hai. Bheje gaye paisay kabhi wapas nahi aate.', severity: 'medium', date: '2026-12-03' },
  { id: 'a6', title: 'Fake Online Shopping', body: 'Online shopping par advance payment se pehle seller ko check karo — fake pages paisay le kar ghayab ho jate hain. Cash on Delivery ko prefer karo.', severity: 'medium', date: '2026-12-03' }
]
export function getAlerts() {
  const stored = read(K.alerts, null)
  if (!stored) { write(K.alerts, DEFAULT_ALERTS); return DEFAULT_ALERTS }
  return stored
}
export function saveAlerts(alerts) { write(K.alerts, alerts) }

// --- admin ---
// SECURITY (Dec 2026 audit + server-side admin): localStorage-only admin
// login is DISABLED, permanently. The old code compared the passcode in the
// browser — any VITE_ variable is embedded in the public JS bundle, so the
// passcode was public, and anyone who knew it could approve their own
// JazzCash payment and grant themselves Pro for free. There is NO safe
// client-side passcode. Admin now lives server-side only:
//  netlify/functions/admin-login.js (checks SACH_AI_ADMIN_TOKEN, server env)
//  netlify/functions/admin-approve.js (mints a signed approval code)
//  netlify/functions/verify-approval.js (customer activates Pro with the code)
//  src/lib/adminApi.js (frontend client) — see docs/ADMIN_SETUP.md.
// Until then adminLogin() always refuses, on purpose.
export function isAdmin() { return false }
export function adminLogin(_passcode) {
  return { ok: false, error: 'Admin login band hai — server-side admin abhi set nahi hai. Pehle Supabase Auth + Netlify Function se admin approval lagao.' }
}
export function adminLogout() { localStorage.removeItem(K.admin) }

// --- environment / integration status (honest chips) ---
export function integrationStatus() {
  return {
    supabase: Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY),
    stripe: Boolean(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY),
    gemini: false, // LLM runs server-side in the Netlify function; frontend cannot see the key
    jazzcash: import.meta.env.VITE_JAZZCASH_NUMBER || '',
    easypaisa: import.meta.env.VITE_EASYPAISA_NUMBER || ''
  }
}
