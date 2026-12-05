import { useState } from 'react'
import { t } from '../lib/i18n.js'
import { verdictColor } from '../lib/engine.js'

const COLORS = {
  green: { badge: 'bg-green-100 text-green-800 border-green-400', ring: 'stroke-green-600', text: 'text-green-700', word: 'text-green-600' },
  red: { badge: 'bg-red-100 text-red-800 border-red-400', ring: 'stroke-red-600', text: 'text-red-700', word: 'text-red-600' },
  amber: { badge: 'bg-amber-100 text-amber-800 border-amber-400', ring: 'stroke-amber-600', text: 'text-amber-700', word: 'text-amber-600' },
  slate: { badge: 'bg-slate-100 text-slate-800 border-slate-300', ring: 'stroke-slate-500', text: 'text-slate-700', word: 'text-slate-600' }
}

function verdictWord(result, lang) {
  const c = verdictColor(result.verdict)
  if (c === 'green') return { word: t(lang, 'verdictTrue'), reason: t(lang, 'reasonTrue') }
  if (c === 'red') return { word: t(lang, 'verdictScam'), reason: t(lang, 'reasonScam') }
  return { word: t(lang, 'verdictDoubt'), reason: t(lang, 'reasonDoubt') }
}

export default function Report({ result, lang }) {
  const [copied, setCopied] = useState(false)
  const color = COLORS[verdictColor(result.verdict)] || COLORS.slate
  const { word, reason } = verdictWord(result, lang)
  const circumference = 2 * Math.PI * 52
  const offset = circumference - (result.score / 100) * circumference

  const shareText = `SachAI Check Result:\nVerdict: ${word} (${result.score}%)\n${reason}\n\nChecked: ${(result.input || '').slice(0, 200)}\n\nForward karne se pehle check karo — SachAI (VeriCheck PK)`
  const waLink = 'https://wa.me/?text=' + encodeURIComponent(shareText)

  function copyResult() {
    navigator.clipboard?.writeText(shareText).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div className="mt-6 bg-white rounded-3xl shadow-xl border-2 border-gold/40 p-5 sm:p-7">
      <div className="text-center">
        <p className={`text-6xl sm:text-7xl font-extrabold tracking-tight ${color.word}`}>{word}</p>
        <p className="mt-3 text-lg text-slate-700 font-medium max-w-xl mx-auto">{reason}</p>
      </div>

      <div className="mt-6 flex flex-col sm:flex-row items-center gap-6">
        <div className="relative w-36 h-36 shrink-0">
          <svg viewBox="0 0 120 120" className="w-36 h-36 -rotate-90">
            <circle cx="60" cy="60" r="52" fill="none" stroke="#e2e8f0" strokeWidth="10" />
            <circle cx="60" cy="60" r="52" fill="none" className={color.ring} strokeWidth="10" strokeLinecap="round"
              strokeDasharray={circumference} strokeDashoffset={offset} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-3xl font-bold ${color.text}`}>{result.score}%</span>
            <span className="text-xs text-slate-500">{t(lang, 'trustScore')}</span>
          </div>
        </div>
        <div className="flex-1 text-center sm:text-start">
          <span className={`inline-block px-4 py-2 rounded-full border font-bold text-base ${color.badge}`}>{result.verdict}</span>
          <p className="mt-3 text-sm text-slate-600">
            {t(lang, 'method')}: <span className="font-medium text-slate-800">{result.method}</span>
          </p>
          {result.llm && result.llm.summary && (
            <p className="mt-2 text-sm text-slate-700 bg-gold-soft border border-gold/30 rounded-xl px-3 py-2">
              <strong className="text-forest">{t(lang, 'aiNote')}:</strong> {result.llm.summary}
            </p>
          )}
          {result.hosts && result.hosts.length > 0 && (
            <p className="mt-2 text-xs text-slate-500 break-all">Link domain: {result.hosts.join(', ')}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2 justify-center sm:justify-start">
            <a href={waLink} target="_blank" rel="noreferrer"
              className="bg-green-600 hover:bg-green-700 text-white font-bold px-5 py-3 rounded-xl text-sm">
              {t(lang, 'shareWhatsApp')}
            </a>
            <button onClick={copyResult} className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-3 rounded-xl text-sm">
              {copied ? t(lang, 'copied') : t(lang, 'copyResult')}
            </button>
          </div>
        </div>
      </div>

      <h3 className="mt-7 font-bold text-forest text-lg">{t(lang, 'evidence')}</h3>
      <ul className="mt-2 space-y-2">
        {result.evidence.map((e, i) => (
          <li key={i} className="flex gap-2 text-sm text-slate-700">
            <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${e.weight < 0 ? 'bg-red-500' : e.weight > 0 ? 'bg-green-500' : 'bg-slate-400'}`} />
            <span>
              {e.text}
              {e.source && (
                <> — <a href={e.source.url} target="_blank" rel="noreferrer" className="text-forest underline font-medium">{e.source.name}</a></>
              )}
            </span>
          </li>
        ))}
      </ul>

      {result.sources && result.sources.length > 0 && (
        <>
          <h3 className="mt-7 font-bold text-forest text-lg">{t(lang, 'sources')}</h3>
          <ul className="mt-2 space-y-1">
            {result.sources.map((s, i) => (
              <li key={i} className="text-sm">
                <a href={s.url} target="_blank" rel="noreferrer" className="text-forest underline break-all">{s.name} — {s.url}</a>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
