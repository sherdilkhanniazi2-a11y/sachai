import { useState } from 'react'
import { verifyContent } from '../lib/engine.js'
import { consumeCredit, getCredits, addHistory } from '../lib/store.js'
import { t } from '../lib/i18n.js'
import Report from './Report.jsx'

const EXAMPLES = [
  'Mubarak! Aap ko BISP ki taraf se Rs 13,500 mil gaye hain. Payment hasil karne ke liye is link par click karein: http://bisp-payment-8171.xyz/claim aur Rs 500 fee jama karwayein.',
  'URGENT: Your bank account will be BLOCKED in 24 hours. Verify now: http://bank-verify-pk.top/login — enter your OTP to keep your account active.',
  'Congratulations! You have won a Toyota Corolla in the Jazz lottery. Pay Rs 5,000 delivery tax to receive your prize.'
]

export default function Checker({ lang }) {
  const [input, setInput] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [ocrStatus, setOcrStatus] = useState('')
  const [error, setError] = useState('')

  async function runCheck(text) {
    const clean = (text || '').trim()
    if (!clean) { setError('Pehle message, link ya text paste karo.'); return }
    const credit = consumeCredit()
    if (!credit.ok) { setError(t(lang, 'dailyLimit')); return }
    setError('')
    setLoading(true)
    setResult(null)
    try {
      // Prefer the server function (real URL fetch + optional Gemini/Tavily).
      const res = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: clean })
      })
      if (res.ok) {
        const data = await res.json()
        setResult(data)
        addHistory(data)
        return
      }
      throw new Error('server unavailable')
    } catch {
      // Local fallback: same engine, runs fully offline in the browser.
      const data = verifyContent(clean)
      data.method = data.method + ' (local)'
      setResult(data)
      addHistory(data)
    } finally {
      setLoading(false)
    }
  }

  async function handleOcr(file) {
    if (!file) return
    setOcrStatus(t(lang, 'ocrReading'))
    setError('')
    try {
      const { createWorker } = await import('tesseract.js')
      const worker = await createWorker(['eng', 'urd'])
      const { data } = await worker.recognize(file)
      await worker.terminate()
      setOcrStatus('')
      if (data.text && data.text.trim()) {
        setInput(data.text.trim())
        runCheck(data.text.trim())
      } else {
        setError('Photo se koi text nahi parha gaya. Saaf screenshot try karo.')
      }
    } catch {
      setOcrStatus('')
      setError('Photo parhna fail ho gaya. Text paste kar ke check karo.')
    }
  }

  const credits = getCredits()

  return (
    <div className="w-full">
      <div className="bg-white rounded-3xl shadow-xl border-2 border-forest/10 p-4 sm:p-6">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={5}
          maxLength={5000}
          placeholder={t(lang, 'checkPlaceholder')}
          className="w-full rounded-2xl border-2 border-slate-200 focus:border-forest p-4 text-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-forest/30 resize-y"
        />
        <div className="mt-4 flex flex-col gap-3">
          <button
            onClick={() => runCheck(input)}
            disabled={loading}
            className="w-full bg-forest hover:bg-forest-light disabled:opacity-50 text-white font-extrabold text-xl px-6 py-4 rounded-2xl shadow-lg"
          >
            {loading ? t(lang, 'checking') : '✓ ' + t(lang, 'checkBtn')}
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <label className="cursor-pointer bg-gold-soft hover:bg-gold/20 text-forest font-bold px-4 py-3 rounded-xl text-sm border border-gold/40">
              📷 {t(lang, 'uploadShot')}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleOcr(e.target.files[0])} />
            </label>
            <span className="text-sm text-slate-500 ms-auto font-medium">
              {credits.limit === Infinity
                ? t(lang, 'unlimited')
                : `${t(lang, 'checksLeft')}: ${credits.limit - credits.used} / ${credits.limit}`}
            </span>
          </div>
        </div>
        {ocrStatus && <p className="mt-3 text-sm text-forest font-medium">{ocrStatus}</p>}
        {error && <p className="mt-3 text-sm text-red-600 font-medium">{error}</p>}
        <div className="mt-5">
          <span className="font-bold text-slate-700">{t(lang, 'tryExample')}</span>
          <div className="mt-2 flex flex-col gap-2">
            {EXAMPLES.map((ex, i) => (
              <button key={i} onClick={() => { setInput(ex); runCheck(ex) }}
                className="text-start bg-forest-soft hover:bg-gold-soft border border-forest/10 rounded-xl px-3 py-2.5 text-xs text-slate-600 line-clamp-2">
                {ex}
              </button>
            ))}
          </div>
        </div>
      </div>
      {result && <Report result={result} lang={lang} />}
    </div>
  )
}
