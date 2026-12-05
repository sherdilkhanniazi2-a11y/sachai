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

export default function Checker({ lang, onChecked }) {
  const [input, setInput] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [ocrStatus, setOcrStatus] = useState('')
  const [error, setError] = useState('')

  async function runCheck(text) {
    const clean = (text || '').trim()
    if (!clean) { setError('Please paste a message, link or text to check.'); return }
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
        onChecked && onChecked(data.method)
        return
      }
      throw new Error('server unavailable')
    } catch {
      // Local fallback: same engine, runs fully offline in the browser.
      const data = verifyContent(clean)
      data.method = data.method + ' (local)'
      setResult(data)
      addHistory(data)
      onChecked && onChecked(data.method)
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
        setError('Could not read any text from this image. Try a clearer screenshot.')
      }
    } catch {
      setOcrStatus('')
      setError('OCR failed in this browser. Please paste the text instead.')
    }
  }

  const credits = getCredits()

  return (
    <div className="w-full">
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-4 sm:p-6">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={5}
          maxLength={5000}
          placeholder={t(lang, 'checkPlaceholder')}
          className="w-full rounded-xl border border-slate-300 p-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 resize-y"
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            onClick={() => runCheck(input)}
            disabled={loading}
            className="bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold px-6 py-3 rounded-xl"
          >
            {loading ? t(lang, 'checking') : t(lang, 'checkBtn')}
          </button>
          <label className="cursor-pointer bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium px-4 py-3 rounded-xl text-sm">
            {t(lang, 'uploadShot')}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => handleOcr(e.target.files[0])} />
          </label>
          <span className="text-xs text-slate-500 ms-auto">
            {credits.limit === Infinity ? t(lang, 'unlimited') : `${credits.limit - credits.used} / ${credits.limit} ${t(lang, 'creditsLeft')}`}
          </span>
        </div>
        {ocrStatus && <p className="mt-2 text-sm text-teal-700">{ocrStatus}</p>}
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        <div className="mt-4 text-sm text-slate-600">
          <span className="font-medium">{t(lang, 'tryExample')}</span>
          <div className="mt-2 flex flex-col gap-2">
            {EXAMPLES.map((ex, i) => (
              <button key={i} onClick={() => { setInput(ex); runCheck(ex) }}
                className="text-start bg-slate-50 hover:bg-teal-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-600 line-clamp-2">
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
