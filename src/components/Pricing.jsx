import { t } from '../lib/i18n.js'
import { getSubscription } from '../lib/store.js'

export const PLANS = [
  {
    id: 'free', name: 'Free', pkr: 0, usd: 0,
    features: ['3 checks per day', 'Text & link verification', 'Basic evidence report', 'WhatsApp sharing']
  },
  {
    id: 'pro', name: 'Pro', pkr: 999, usd: 4.99, popular: true,
    features: ['Unlimited text, link & OCR checks', 'Priority fast analysis', 'Detailed source breakdown', 'Ad-free experience', 'Full history']
  },
  {
    id: 'business', name: 'Business', pkr: 2999, usd: 14.99,
    features: ['Everything in Pro', 'Bulk message checking', 'API access key for newsrooms', 'Team dashboard (up to 5 seats)', 'Priority support']
  }
]

export default function Pricing({ lang }) {
  const sub = getSubscription()
  return (
    <div className="grid md:grid-cols-3 gap-6">
      {PLANS.map((p) => (
        <div key={p.id} className={`bg-white rounded-2xl border p-6 flex flex-col ${p.popular ? 'border-teal-600 shadow-lg ring-1 ring-teal-600' : 'border-slate-200 shadow'}`}>
          {p.popular && <span className="self-start bg-teal-600 text-white text-xs font-semibold px-3 py-1 rounded-full">Most popular</span>}
          <h3 className="mt-2 text-xl font-bold text-slate-800">{p.id === 'free' ? t(lang, 'free') : p.id === 'pro' ? t(lang, 'pro') : t(lang, 'business')}</h3>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {p.pkr === 0 ? 'PKR 0' : `PKR ${p.pkr.toLocaleString()}`}
            <span className="text-sm font-normal text-slate-500">{t(lang, 'perMonth')}</span>
          </p>
          <p className="text-sm text-slate-500">{p.pkr === 0 ? 'Free forever' : `$${p.usd} / month`}</p>
          <ul className="mt-4 space-y-2 text-sm text-slate-700 flex-1">
            {p.features.map((f) => <li key={f} className="flex gap-2"><span className="text-teal-600 font-bold">✓</span>{f}</li>)}
          </ul>
          {sub.plan === p.id
            ? <span className="mt-6 text-center bg-teal-50 text-teal-700 font-semibold py-3 rounded-xl">{t(lang, 'currentPlan')}</span>
            : <a href="#/payments" className="mt-6 text-center bg-teal-600 hover:bg-teal-700 text-white font-semibold py-3 rounded-xl">
                {p.id === 'free' ? 'Start free' : t(lang, 'upgrade')}
              </a>}
        </div>
      ))}
    </div>
  )
}
