import { getAlerts } from '../lib/store.js'

const SEV = {
  high: 'bg-red-100 text-red-800 border-red-300',
  medium: 'bg-amber-100 text-amber-800 border-amber-300',
  low: 'bg-forest-soft text-forest border-forest/20'
}

export default function Alerts() {
  const alerts = getAlerts()
  return (
    <div className="grid md:grid-cols-2 gap-4">
      {alerts.map((a) => (
        <article key={a.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center gap-2">
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${SEV[a.severity] || SEV.low}`}>
              {a.severity === 'high' ? 'High Risk' : a.severity === 'medium' ? 'Medium Risk' : 'Info'}
            </span>
            <span className="text-xs text-slate-400">{a.date}</span>
          </div>
          <h3 className="mt-2 font-bold text-forest">⚠ {a.title}</h3>
          <p className="mt-1 text-sm text-slate-600 leading-relaxed">{a.body}</p>
        </article>
      ))}
    </div>
  )
}
