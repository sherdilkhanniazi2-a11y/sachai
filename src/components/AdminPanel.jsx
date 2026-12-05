import { useState } from 'react'
import { isAdmin, adminLogin, adminLogout, getAllUsers, getRevenue, getPayments, setPaymentStatus, getAlerts, saveAlerts } from '../lib/store.js'
import { t } from '../lib/i18n.js'

export default function AdminPanel({ lang }) {
  const [authed, setAuthed] = useState(isAdmin())
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [payments, setPayments] = useState(getPayments())
  const [alerts, setAlerts] = useState(getAlerts())
  const [newTitle, setNewTitle] = useState('')
  const [newBody, setNewBody] = useState('')
  const [newSeverity, setNewSeverity] = useState('high')

  if (!authed) {
    return (
      <div className="max-w-md mx-auto bg-white rounded-3xl border-2 border-gold/40 shadow-xl p-6">
        <h2 className="text-xl font-extrabold text-forest">{t(lang, 'adminTitle')}</h2>
        <p className="mt-2 text-sm text-slate-600">{t(lang, 'adminLoginNote')}</p>
        <form className="mt-4 space-y-3" onSubmit={(e) => {
          e.preventDefault()
          const r = adminLogin(pass)
          if (r.ok) setAuthed(true)
          else setErr(r.error)
        }}>
          <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder={t(lang, 'adminPasscode')}
            className="w-full border-2 border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest" />
          {err && <p className="text-sm text-red-600">{err}</p>}
          <button className="w-full bg-forest hover:bg-forest-light text-white font-bold py-3 rounded-xl">Admin Panel Kholo</button>
        </form>
      </div>
    )
  }

  const users = getAllUsers()
  const revenue = getRevenue()
  const pending = payments.filter((p) => p.status === 'pending')

  function decide(id, status) {
    setPaymentStatus(id, status)
    setPayments(getPayments())
  }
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
      <p className="text-sm text-slate-500">Ye figures is device ki storage se hain.</p>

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

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h3 className="font-semibold text-slate-800">Manual Payments (JazzCash)</h3>
        {payments.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">Abhi koi payment nahi aayi.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {payments.map((p) => (
              <li key={p.id} className="border border-slate-200 rounded-xl p-3 flex flex-wrap gap-3 items-center">
                {p.receiptDataUrl && <img src={p.receiptDataUrl} alt="Receipt" className="w-20 h-20 object-cover rounded-lg border" />}
                <div className="flex-1 min-w-48 text-sm text-slate-700">
                  <p><strong>{p.plan}</strong> via {p.method} — {p.senderNumber} {p.txnId ? `· Txn ${p.txnId}` : ''}</p>
                  <p className="text-xs text-slate-500">{new Date(p.createdAt).toLocaleString()} · Status: <strong>{p.status}</strong></p>
                  {p.status === 'approved' && <p className="text-xs text-green-700">Plan is device par active ho gaya.</p>}
                </div>
                {p.status === 'pending' && (
                  <div className="flex gap-2">
                    <button onClick={() => decide(p.id, 'approved')} className="bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-3 py-2 rounded-lg">{t(lang, 'approve')}</button>
                    <button onClick={() => decide(p.id, 'rejected')} className="bg-red-600 hover:bg-red-700 text-white text-sm font-medium px-3 py-2 rounded-lg">{t(lang, 'reject')}</button>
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
