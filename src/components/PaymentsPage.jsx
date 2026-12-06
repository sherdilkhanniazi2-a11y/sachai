import { useState } from 'react'
import { submitPayment, integrationStatus, getPayments, getSubscription, activateSubscriptionFromServer } from '../lib/store.js'
import { verifyApprovalCode } from '../lib/adminApi.js'
import { t } from '../lib/i18n.js'

export const PLANS = [
  { id: 'pro', name: 'Pro', pkr: 999, usd: 4.99, features: ['Unlimited checks', 'Photo / screenshot check (OCR)', 'Full history', 'Priority fast analysis'] },
  { id: 'business', name: 'Business', pkr: 2999, usd: 14.99, features: ['Pro ki sab cheezein', 'Bulk message checking', 'Team ke liye (5 seats)', 'Priority support'] }
]

function statusLabel(p, lang) {
  if (p.status === 'approved') return { text: t(lang, 'receiptApproved'), cls: 'bg-green-50 border-green-300 text-green-800' }
  if (p.status === 'rejected') return { text: t(lang, 'receiptRejected'), cls: 'bg-red-50 border-red-300 text-red-800' }
  return { text: t(lang, 'receiptChecking'), cls: 'bg-amber-50 border-amber-300 text-amber-800' }
}

export default function PaymentsPage({ lang }) {
  const status = integrationStatus()
  const [plan, setPlan] = useState('pro')
  const [sender, setSender] = useState('')
  const [txn, setTxn] = useState('')
  const [receipt, setReceipt] = useState('')
  const [msg, setMsg] = useState('')
  const [copied, setCopied] = useState(false)
  // Approval code — Sherdil WhatsApp par bhejta hai, server verify karta hai
  const [code, setCode] = useState('')
  const [codeMsg, setCodeMsg] = useState('')
  const [codeBusy, setCodeBusy] = useState(false)
  const [payments, setPayments] = useState(getPayments())

  const selected = PLANS.find((p) => p.id === plan) || PLANS[0]
  const sub = getSubscription()
  const activePlan = sub.plan !== 'free' && sub.expiresAt && new Date(sub.expiresAt) > new Date() ? sub.plan : null
  const jazz = status.jazzcash

  function copyNumber() {
    if (!jazz) return
    navigator.clipboard?.writeText(jazz).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  function handleReceipt(file) {
    if (!file) return
    // Receipt guard (Dec 2026 audit): 2 MB max, and check the file's real
    // bytes (magic bytes) — the old code only relied on accept="image/*",
    // which any browser can bypass, and had no size limit at all.
    const MAX_RECEIPT_BYTES = 2 * 1024 * 1024
    if (file.size > MAX_RECEIPT_BYTES) {
      setMsg('Receipt 2 MB se bari hai — chhoti image upload karo.')
      return
    }
    file.arrayBuffer().then((buf) => {
      const b = new Uint8Array(buf)
      const isJpeg = b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
      const isPng = b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47
      const isGif = b.length >= 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46
      const isWebp = b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
      if (!isJpeg && !isPng && !isGif && !isWebp) {
        setMsg('Ye asli image nahi lagti — sirf JPG, PNG, GIF ya WebP receipt upload karo.')
        return
      }
      setMsg('')
      const reader = new FileReader()
      reader.onload = () => setReceipt(String(reader.result))
      reader.readAsDataURL(file)
    }).catch(() => setMsg('Receipt parhi nahi ja saki — dobara try karo.'))
  }

  function submitManual(e) {
    e.preventDefault()
    if (!sender.trim()) { setMsg('Apna mobile number likho jis se payment bheji hai.'); return }
    if (!receipt) { setMsg('Receipt ki screenshot upload karo.'); return }
    const result = submitPayment({ plan, method: 'JazzCash', senderNumber: sender.trim(), txnId: txn.trim(), receiptDataUrl: receipt })
    if (result && result.error) { setMsg(result.error); return }
    setPayments(getPayments())
    setMsg('')
    setSender(''); setTxn(''); setReceipt('')
  }

  return (
    <div className="bg-white rounded-3xl shadow-xl border-2 border-gold/40 p-5 sm:p-7">
      <h2 className="text-2xl sm:text-3xl font-extrabold text-forest text-center">{t(lang, 'proTitle')}</h2>
      <p className="text-center text-slate-600 mt-2">{t(lang, 'proSub')}</p>

      {activePlan && (
        <p className="mt-4 text-center bg-green-50 border border-green-300 text-green-800 font-bold rounded-xl px-4 py-3">
          {activePlan === 'pro' ? t(lang, 'proActive') : t(lang, 'businessActive')}
        </p>
      )}

      <p className="mt-6 font-bold text-forest">{t(lang, 'choosePlan')}</p>
      <div className="mt-2 grid sm:grid-cols-2 gap-3">
        {PLANS.map((p) => (
          <button key={p.id} onClick={() => setPlan(p.id)}
            className={`rounded-2xl border-2 p-4 text-start ${plan === p.id ? 'border-forest bg-forest-soft shadow' : 'border-slate-200 bg-white'}`}>
            <span className="flex items-center justify-between">
              <span className="font-extrabold text-lg text-forest">{p.name}</span>
              <span className="font-extrabold text-lg text-slate-900">Rs {p.pkr.toLocaleString()}<span className="text-sm font-normal text-slate-500">{t(lang, 'perMonth')}</span></span>
            </span>
            <ul className="mt-2 space-y-1 text-sm text-slate-600">
              {p.features.map((f) => <li key={f}>✓ {f}</li>)}
            </ul>
          </button>
        ))}
      </div>

      <div className="mt-6 bg-forest rounded-2xl p-5 text-white">
        <p className="font-bold text-gold">{t(lang, 'jazzcashNumber')}</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span className="text-2xl font-extrabold tracking-wide">{jazz || 'Number set nahi hai'}</span>
          {jazz && (
            <button onClick={copyNumber} className="bg-gold hover:bg-gold-dark text-forest text-sm font-bold px-4 py-2 rounded-full">
              {copied ? t(lang, 'numberCopied') : t(lang, 'copyNumber')}
            </button>
          )}
        </div>
        <p className="mt-3 text-sm text-white/85">{t(lang, 'amountToSend')}: <strong className="text-white">Rs {selected.pkr.toLocaleString()}</strong> ({selected.name})</p>
        <p className="mt-2 text-sm text-white/85">{t(lang, 'bankNote')}</p>
      </div>

      <form onSubmit={submitManual} className="mt-6 space-y-3">
        <input value={sender} onChange={(e) => setSender(e.target.value)} placeholder={t(lang, 'sender')}
          className="w-full border-2 border-slate-200 focus:border-forest rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-forest/30" />
        <input value={txn} onChange={(e) => setTxn(e.target.value)} placeholder={t(lang, 'txn')}
          className="w-full border-2 border-slate-200 focus:border-forest rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-forest/30" />
        <label className="block cursor-pointer bg-gold-soft hover:bg-gold/20 text-forest font-bold px-4 py-3 rounded-xl text-sm text-center border border-gold/40">
          {receipt ? t(lang, 'receiptAttached') : '📷 ' + t(lang, 'receiptUpload')}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => handleReceipt(e.target.files[0])} />
        </label>
        {receipt && <img src={receipt} alt="Receipt preview" className="w-40 h-40 object-cover rounded-xl border" />}
        <button className="w-full bg-forest hover:bg-forest-light text-white font-extrabold text-lg py-4 rounded-2xl shadow-lg">{t(lang, 'submitPayment')}</button>
      </form>
      {msg && <p className="mt-3 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm font-medium">{msg}</p>}

      <div className="mt-6 bg-forest-soft border border-forest/20 rounded-2xl p-4">
        <p className="font-bold text-forest">Approval Code hai? (Sherdil ne WhatsApp par bheja ho)</p>
        <p className="mt-1 text-sm text-slate-600">Payment approve hone par Sherdil tumhein ek code bhejega. Wo code yahan daalo — server check karega, phir Pro on ho jayega.</p>
        <form className="mt-3 flex flex-col sm:flex-row gap-2" onSubmit={async (e) => {
          e.preventDefault()
          if (!code.trim()) { setCodeMsg('Code likho.'); return }
          setCodeBusy(true); setCodeMsg('')
          try {
            const v = await verifyApprovalCode(code.trim(), { txnId: txn.trim(), senderNumber: sender.trim() })
            activateSubscriptionFromServer(v.plan)
            setCodeMsg(`Pro on ho gaya ✅ (${v.plan}) — 1 month ke liye.`)
            setCode('')
          } catch (e2) {
            setCodeMsg(e2.message || 'Code verify nahi hua.')
          } finally { setCodeBusy(false) }
        }}>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="SA1.… code yahan paste karo"
            className="flex-1 border-2 border-slate-200 focus:border-forest rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-forest/30 font-mono text-sm" />
          <button disabled={codeBusy} className="bg-forest hover:bg-forest-light text-white font-bold px-5 py-3 rounded-xl disabled:opacity-50">
            {codeBusy ? 'Check ho raha hai…' : 'Pro On Karo'}
          </button>
        </form>
        {codeMsg && <p className="mt-2 text-sm font-medium text-slate-700">{codeMsg}</p>}
      </div>

      <div className="mt-8">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-forest text-lg">{t(lang, 'yourPayments')}</h3>
          <button onClick={() => setPayments(getPayments())} className="text-sm text-forest underline font-medium">{t(lang, 'refreshStatus')}</button>
        </div>
        {payments.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">{t(lang, 'noPayments')}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {payments.map((p) => {
              const s = statusLabel(p, lang)
              return (
                <li key={p.id} className={`border rounded-2xl p-4 ${s.cls}`}>
                  <p className="font-bold">{p.plan === 'pro' ? 'Pro' : 'Business'} — Rs {(p.plan === 'pro' ? 999 : 2999).toLocaleString()} · JazzCash · {p.senderNumber}</p>
                  <p className="mt-1 text-sm font-medium">
                    {p.status === 'pending' ? `✓ ${t(lang, 'receiptGot')} — ${t(lang, 'receiptChecking')}` : s.text}
                  </p>
                  <p className="mt-1 text-xs opacity-70">{new Date(p.createdAt).toLocaleString()}</p>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
