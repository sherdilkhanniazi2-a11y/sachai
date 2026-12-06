import { useEffect, useState } from 'react'
import { getAllUsers, getRevenue, getPayments, getAlerts, saveAlerts } from '../lib/store.js'
import { adminLoginWithToken, adminLogout, adminApprove, fetchServerPending, getAdminSession, isServerAdmin } from '../lib/adminApi.js'
import { t } from '../lib/i18n.js'

// Server-side admin panel (Dec 2026).
// Login = token goes ONLY to the Netlify Function admin-login, which checks
// it against SACH_AI_ADMIN_TOKEN (server env var, never in this code) and
// returns a 12-hour session. Approve = the Function decides; this page only
// shows the approval code the server minted, which Sherdil sends to the
// customer on WhatsApp. No passcode is ever checked in this file.
export default function AdminPanel({ lang }) {
  const [authed, setAuthed] = useState(isServerAdmin())
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [payments, setPayments] = useState(getPayments())
  const [serverPayments, setServerPayments] = useState(null) // null = not loaded / not configured
  const [alerts, setAlerts] = useState(getAlerts())
  const [newTitle, setNewTitle] = useState('')
  const [newBody, setNewBody] = useState('')
  const [newSeverity, setNewSeverity] = useState('high')
  // Manual approve form — Sherdil gets TxnId + number from JazzCash SMS / WhatsApp
  const [sender, setSender] = useState('')
  const [txn, setTxn] = useState('')
  const [plan, setPlan] = useState('pro')
  const [result, setResult] = useState(null) // { action, approvalCode, ... }
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!authed) return
    fetchServerPending()
      .then((d) => { if (d.configured) setServerPayments(d.payments) })
      .catch(() => { /* Supabase not configured — local list is the fallback */ })
  }, [authed])

  async function doLogin(e) {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      await adminLoginWithToken(pass)
      setPass('')
      setAuthed(true)
      setPayments(getPayments())
    } catch (e2) {
      setErr(e2.message || 'Login nahi hua.')
    } finally { setBusy(false) }
  }

  async function decide(p, action) {
    setErr(''); setResult(null); setBusy(true)
    try {
      const r = await adminApprove({ txnId: p.txnId, senderNumber: p.senderNumber, plan: p.plan, action })
      setResult(r)
      setPayments(getPayments())
    } catch (e2) {
      setErr(e2.message || 'Approve nahi hua.')
    } finally { setBusy(false) }
  }

  async function decideManual(e) {
    e.preventDefault()
    if (!sender.trim() || !txn.trim()) { setErr('Sender number aur TxnId dono likho.'); return }
    await decide({ txnId: txn.trim(), senderNumber: sender.trim(), plan }, 'approve')
  }

  function copyCode() {
    if (!result || !result.approvalCode) return
    navigator.clipboard?.writeText(result.approvalCode).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  if (!authed) {
    return (
      <div className="max-w-md mx-auto bg-white rounded-3xl border-2 border-gold/40 shadow-xl p-6">
        <h2 className="text-xl font-extrabold text-forest">{t(lang, 'adminTitle')}</h2>
        <p className="mt-2 text-sm text-slate-600">
          Admin login sirf server par check hota hai. Token yahan save nahi hota — ye sirf
          Netlify Function ko bheja jata hai. Token Netlify mein <strong>SACH_AI_ADMIN_TOKEN</strong> hai.
        </p>
        <form className="mt-4 space-y-3" onSubmit={doLogin}>
          <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Admin Token"
            className="w-full border-2 border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest" />
          {err && <p className="text-sm text-red-600">{err}</p>}
          <button disabled={busy} className="w-full bg-forest hover:bg-forest-light text-white font-bold py-3 rounded-xl disabled:opacity-50">
            {busy ? 'Check ho raha hai…' : 'Admin Panel Kholo'}
          </button>
        </form>
        <p className="mt-3 text-xs text-slate-500">Token set nahi hai? docs/ADMIN_SETUP.md mein steps hain — pehle Netlify mein token set karo.</p>
      </div>
    )
  }

  const users = getAllUsers()
  const revenue = getRevenue()
  const pending = payments.filter((p) => p.status === 'pending')

  function publishAlert(e) {
    e.preventDefault()
    if (!newTitle.trim() || !newBody.trim()) return
    const next = [{ id: 'a_' + Date.now(), title: newTitle.trim(), body: newBody.trim(), severity: newSeverity, date: new Date().toISOString().slice(0, 10) }, ...alerts]
    saveAlerts(next)
    setAlerts(next)
    setNewTitle('')
    setNewBody('')
  }
  function removeAlert(id) {
    const next = alerts.filter((a) => a.id !== id)
    saveAlerts(next)
    setAlerts(next)
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold text-slate-800">{t(lang, 'adminTitle')}</h2>
        <button onClick={() => { adminLogout(); setAuthed(false) }} className="text-sm text-slate-600 underline">Admin se Log Out karo</button>
      </div>
      <p className="text-sm text-slate-500">Approve sirf server karta hai — is panel se koi bhi apni payment khud approve nahi kar sakta.</p>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <p className="text-sm text-slate-500">{t(lang, 'users')}</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">{users.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <p className="text-sm text-slate-500">{t(lang, 'revenue')}</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">{revenue.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <p className="text-sm text-slate-500">{t(lang, 'pendingPayments')}</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">{pending.length}</p>
        </div>
      </div>

      {/* Manual approve — works even without Supabase, TxnId JazzCash SMS / WhatsApp se */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h3 className="font-semibold text-slate-800">Payment Approve Karo (TxnId se)</h3>
        <p className="mt-1 text-sm text-slate-500">Customer ka sender number aur TxnId likho — ye JazzCash SMS ya WhatsApp se milega. Approve par server ek code dega, wo code customer ko WhatsApp par bhejo.</p>
        <form onSubmit={decideManual} className="mt-3 space-y-3">
          <input value={sender} onChange={(e) => setSender(e.target.value)} placeholder="Sender mobile number (jis se payment aayi)"
            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-forest" />
          <input value={txn} onChange={(e) => setTxn(e.target.value)} placeholder="Transaction ID (TxnId)"
            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-forest" />
          <div className="flex gap-3 items-center">
            <select value={plan} onChange={(e) => setPlan(e.target.value)} className="border border-slate-300 rounded-xl px-3 py-2.5">
              <option value="pro">Pro — Rs 999</option>
              <option value="business">Business — Rs 2,999</option>
            </select>
            <button disabled={busy} className="bg-green-600 hover:bg-green-700 text-white font-semibold px-5 py-2.5 rounded-xl disabled:opacity-50">
              {busy ? 'Server check kar raha hai…' : 'Approve Karo'}
            </button>
          </div>
        </form>
        {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
        {result && result.action === 'approved' && result.approvalCode && (
          <div className="mt-4 bg-green-50 border border-green-300 rounded-xl p-4">
            <p className="font-bold text-green-800">Approve ho gaya ✅ — ye code customer ko WhatsApp par bhejo:</p>
            <p className="mt-2 break-all font-mono text-sm bg-white border rounded-lg p-3">{result.approvalCode}</p>
            <button onClick={copyCode} className="mt-2 bg-forest text-white text-sm font-bold px-4 py-2 rounded-full">{copied ? 'Copy ho gaya ✓' : 'Code Copy Karo'}</button>
            <p className="mt-2 text-xs text-slate-500">Code 30 din valid hai, sirf is TxnId + is number ke liye. {result.supabaseRecorded ? 'Supabase mein bhi record ho gaya.' : 'Supabase set nahi hai, is liye sirf code se Pro on hoga.'}</p>
          </div>
        )}
        {result && result.action === 'rejected' && (
          <p className="mt-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">Payment reject kar di gayi.</p>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h3 className="font-semibold text-slate-800">Manual Payments (JazzCash)</h3>
        {serverPayments && serverPayments.length > 0 && (
          <p className="mt-1 text-xs text-green-700">Supabase se {serverPayments.length} pending payments mili hain.</p>
        )}
        {payments.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">Is device par abhi koi payment nahi aayi. (Payments dosre device par submit hoti hain — un ke liye upar TxnId wala form use karo.)</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {payments.map((p) => (
              <li key={p.id} className="border border-slate-200 rounded-xl p-3 flex flex-wrap gap-3 items-center">
                {p.receiptDataUrl && <img src={p.receiptDataUrl} alt="Receipt" className="w-20 h-20 object-cover rounded-lg border" />}
                <div className="flex-1 min-w-48 text-sm text-slate-700">
                  <p><strong>{p.plan}</strong> via {p.method} — {p.senderNumber} {p.txnId ? `· Txn ${p.txnId}` : ''}</p>
                  <p className="text-xs text-slate-500">{new Date(p.createdAt).toLocaleString()} · Status: <strong>{p.status}</strong></p>
                </div>
                {p.status === 'pending' && (
                  <div className="flex gap-2">
                    <button disabled={busy} onClick={() => decide(p, 'approved')} className="bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-3 py-2 rounded-lg disabled:opacity-50">{t(lang, 'approve')}</button>
                    <button disabled={busy} onClick={() => decide(p, 'rejected')} className="bg-red-600 hover:bg-red-700 text-white text-sm font-medium px-3 py-2 rounded-lg disabled:opacity-50">{t(lang, 'reject')}</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h3 className="font-semibold text-slate-800">Naya Scam Alert Publish Karo</h3>
        <form onSubmit={publishAlert} className="mt-3 space-y-3">
          <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder={t(lang, 'alertTitle')}
            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-forest" />
          <textarea value={newBody} onChange={(e) => setNewBody(e.target.value)} rows={3} placeholder={t(lang, 'alertBody')}
            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-forest" />
          <div className="flex gap-3 items-center">
            <select value={newSeverity} onChange={(e) => setNewSeverity(e.target.value)} className="border border-slate-300 rounded-xl px-3 py-2.5">
              <option value="high">High Risk</option>
              <option value="medium">Medium Risk</option>
              <option value="low">Info</option>
            </select>
            <button className="bg-forest hover:bg-forest-light text-white font-semibold px-5 py-2.5 rounded-xl">{t(lang, 'publishAlert')}</button>
          </div>
        </form>
        <ul className="mt-4 space-y-2">
          {alerts.map((a) => (
            <li key={a.id} className="flex justify-between gap-3 text-sm text-slate-700 border-b border-slate-100 pb-2">
              <span><strong>{a.title}</strong> <span className="text-slate-400">({a.date})</span></span>
              <button onClick={() => removeAlert(a.id)} className="text-red-600 underline shrink-0">Delete Karo</button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
