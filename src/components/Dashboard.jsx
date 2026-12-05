import { useState } from 'react'
import { getHistory, getCredits, getSubscription, clearHistory, getPayments } from '../lib/store.js'
import { t } from '../lib/i18n.js'
import { verdictColor } from '../lib/engine.js'

const BADGE = {
  green: 'bg-green-100 text-green-800',
  red: 'bg-red-100 text-red-800',
  amber: 'bg-amber-100 text-amber-800',
  slate: 'bg-slate-100 text-slate-800'
}

export default function Dashboard({ lang }) {
  const [history, setHistory] = useState(getHistory())
  const credits = getCredits()
  const sub = getSubscription()
  const payments = getPayments()
  const activePlan = sub.plan !== 'free' && sub.expiresAt && new Date(sub.expiresAt) > new Date() ? sub.plan : 'free'

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <p className="text-sm text-slate-500">{t(lang, 'creditsLeft')}</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">
            {credits.limit === Infinity ? t(lang, 'unlimited') : `${credits.limit - credits.used} / ${credits.limit}`}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <p className="text-sm text-slate-500">{t(lang, 'currentPlan')}</p>
          <p className="text-2xl font-bold text-slate-800 mt-1 capitalize">{activePlan}</p>
          {sub.expiresAt && activePlan !== 'free' && (
            <p className="text-xs text-slate-500 mt-1">Renews/expires: {new Date(sub.expiresAt).toLocaleDateString()}</p>
          )}
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between">
          <p className="text-sm text-slate-500">Total checks</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">{history.length}</p>
          <a href="#/payments" className="mt-2 inline-block text-center bg-teal-600 hover:bg-teal-700 text-white font-semibold px-4 py-2 rounded-xl text-sm">
            {t(lang, 'upgrade')}
          </a>
        </div>
      </div>

      {payments.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="font-semibold text-slate-800">Your manual payments</h3>
          <ul className="mt-2 space-y-1 text-sm text-slate-600">
            {payments.map((p) => (
              <li key={p.id}>{p.method} — {p.plan} — <span className="font-medium">{p.status}</span> — {new Date(p.createdAt).toLocaleDateString()}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <div className="flex justify-between items-center">
          <h3 className="font-semibold text-slate-800">{t(lang, 'history')}</h3>
          {history.length > 0 && (
            <button onClick={() => { clearHistory(); setHistory([]) }} className="text-sm text-red-600 underline">Clear history</button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">{t(lang, 'noHistory')}</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {history.map((h) => (
              <li key={h.id} className="py-3 flex flex-wrap items-center gap-3">
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${BADGE[verdictColor(h.verdict)]}`}>{h.verdict}</span>
                <span className="font-bold text-slate-800">{h.score}%</span>
                <span className="text-sm text-slate-600 flex-1 min-w-40 truncate">{h.input}</span>
                <span className="text-xs text-slate-400">{new Date(h.checkedAt).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
