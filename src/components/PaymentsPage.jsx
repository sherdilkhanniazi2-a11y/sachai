import { useState } from 'react'
import { submitPayment, integrationStatus } from '../lib/store.js'
import { t } from '../lib/i18n.js'
import { PLANS } from './Pricing.jsx'

export default function PaymentsPage({ lang }) {
  const status = integrationStatus()
  const [plan, setPlan] = useState('pro')
  const [currency, setCurrency] = useState('pkr')
  const [method, setMethod] = useState('JazzCash')
  const [sender, setSender] = useState('')
  const [txn, setTxn] = useState('')
  const [receipt, setReceipt] = useState('')
  const [msg, setMsg] = useState('')
  const [checkoutBusy, setCheckoutBusy] = useState(false)

  const selected = PLANS.find((p) => p.id === plan) || PLANS[1]
  const amount = currency === 'pkr' ? `PKR ${selected.pkr.toLocaleString()}` : `$${selected.usd}`

  async function stripeCheckout() {
    setCheckoutBusy(true)
    setMsg('')
    try {
      const res = await fetch('/api/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, currency })
      })
      const data = await res.json()
      if (res.ok && data.url) { window.location.href = data.url; return }
      setMsg(data.error || 'Card checkout failed. Use JazzCash / EasyPaisa below.')
    } catch {
      setMsg('Card checkout is unavailable in this preview (no Netlify Functions). Deploy to Netlify or use JazzCash / EasyPaisa below.')
    } finally {
      setCheckoutBusy(false)
    }
  }

  function handleReceipt(file) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setReceipt(String(reader.result))
    reader.readAsDataURL(file)
  }

  function submitManual(e) {
    e.preventDefault()
    if (!sender.trim()) { setMsg('Please enter the mobile number you paid from.'); return }
    submitPayment({ plan, method, senderNumber: sender.trim(), txnId: txn.trim(), receiptDataUrl: receipt })
    setMsg('Receipt submitted. Status: ' + t(lang, 'pending') + '. An admin will review it.')
    setSender(''); setTxn(''); setReceipt('')
  }

  const jazz = status.jazzcash
  const easy = status.easypaisa

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="bg-white rounded-2xl border border-slate-200 shadow p-6">
        <h2 className="text-xl font-bold text-slate-800">{t(lang, 'paymentsTitle')}</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {PLANS.filter((p) => p.id !== 'free').map((p) => (
            <button key={p.id} onClick={() => setPlan(p.id)}
              className={`px-4 py-2 rounded-xl border font-medium ${plan === p.id ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-slate-700 border-slate-300'}`}>
              {p.name} — PKR {p.pkr.toLocaleString()} / ${p.usd}
            </button>
          ))}
          <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="border border-slate-300 rounded-xl px-3 py-2">
            <option value="pkr">Pay in PKR</option>
            <option value="usd">Pay in USD</option>
          </select>
        </div>

        <h3 className="mt-6 font-semibold text-slate-800">Pay by card (Stripe)</h3>
        <p className="mt-1 text-sm text-slate-500">{status.stripe ? t(lang, 'stripeOn') : t(lang, 'stripeOff')}</p>
        <button onClick={stripeCheckout} disabled={checkoutBusy}
          className="mt-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold px-5 py-3 rounded-xl">
          {checkoutBusy ? 'Redirecting…' : `Pay ${amount} with card`}
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow p-6">
        <h3 className="font-semibold text-slate-800 text-lg">{t(lang, 'manualTitle')}</h3>
        <p className="mt-1 text-sm text-slate-600">{t(lang, 'manualNote')}</p>
        <div className="mt-3 grid sm:grid-cols-2 gap-3 text-sm">
          <div className="bg-teal-50 border border-teal-200 rounded-xl p-3">
            <p className="font-semibold text-teal-800">JazzCash</p>
            <p className="text-slate-700 mt-1">{jazz ? jazz : 'Number not configured yet — owner: set VITE_JAZZCASH_NUMBER.'}</p>
          </div>
          <div className="bg-green-50 border border-green-200 rounded-xl p-3">
            <p className="font-semibold text-green-800">EasyPaisa</p>
            <p className="text-slate-700 mt-1">{easy ? easy : 'Number not configured yet — owner: set VITE_EASYPAISA_NUMBER.'}</p>
          </div>
        </div>
        <p className="mt-3 text-sm font-medium text-slate-800">Amount to send: <strong>{currency === 'pkr' ? `PKR ${selected.pkr.toLocaleString()}` : `$${selected.usd} equivalent`}</strong> ({selected.name})</p>
        <form onSubmit={submitManual} className="mt-4 space-y-3">
          <div className="flex gap-2">
            {['JazzCash', 'EasyPaisa'].map((m) => (
              <button type="button" key={m} onClick={() => setMethod(m)}
                className={`px-4 py-2 rounded-xl border font-medium ${method === m ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-slate-700 border-slate-300'}`}>{m}</button>
            ))}
          </div>
          <input value={sender} onChange={(e) => setSender(e.target.value)} placeholder={t(lang, 'sender')}
            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          <input value={txn} onChange={(e) => setTxn(e.target.value)} placeholder={t(lang, 'txn')}
            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          <label className="block cursor-pointer bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium px-4 py-3 rounded-xl text-sm text-center">
            {receipt ? 'Receipt attached ✓' : t(lang, 'receiptUpload')}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => handleReceipt(e.target.files[0])} />
          </label>
          {receipt && <img src={receipt} alt="Receipt preview" className="w-40 h-40 object-cover rounded-xl border" />}
          <button className="w-full bg-teal-600 hover:bg-teal-700 text-white font-semibold py-3 rounded-xl">{t(lang, 'submitPayment')}</button>
        </form>
      </div>
      {msg && <p className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl px-4 py-3 text-sm">{msg}</p>}
    </div>
  )
}
