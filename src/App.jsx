import { useEffect, useState } from 'react'
import Checker from './components/Checker.jsx'
import Alerts from './components/Alerts.jsx'
import AdminPanel from './components/AdminPanel.jsx'
import PaymentsPage from './components/PaymentsPage.jsx'
import { t } from './lib/i18n.js'

const LANG = 'ru'

function useHashRoute() {
  const [route, setRoute] = useState(() => (window.location.hash || '#/').replace('#', '') || '/')
  useEffect(() => {
    const onChange = () => setRoute((window.location.hash || '#/').replace('#', '') || '/')
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export default function App() {
  const route = useHashRoute()

  // Secret admin route only — no link, no nav item anywhere.
  if (route === '/sachai-admin') {
    return (
      <div className="min-h-screen bg-white text-slate-800">
        <header className="bg-forest text-white">
          <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-2">
            <span className="bg-gold text-forest w-9 h-9 rounded-xl flex items-center justify-center text-lg font-bold">✓</span>
            <span className="font-bold text-xl">SachAI</span>
          </div>
        </header>
        <main className="max-w-3xl mx-auto px-4 py-8">
          <AdminPanel lang={LANG} />
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white text-slate-800">
      <header className="bg-forest text-white sticky top-0 z-40 shadow">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-2">
          <span className="bg-gold text-forest w-9 h-9 rounded-xl flex items-center justify-center text-lg font-bold">✓</span>
          <span className="font-bold text-xl">SachAI</span>
          <span className="text-xs text-white/70 hidden sm:inline">VeriCheck PK</span>
          <a href="#payment" className="ms-auto bg-gold hover:bg-gold-dark text-forest text-sm font-bold px-4 py-2 rounded-full">
            {t(LANG, 'proTitle').split('—')[0].trim()}
          </a>
        </div>
        <div className="h-1 bg-gold" />
      </header>

      <main className="max-w-3xl mx-auto px-4">
        <section className="text-center pt-10 pb-6">
          <p className="text-forest font-bold tracking-wide">{t(LANG, 'tagline')}</p>
          <h1 className="mt-3 text-4xl sm:text-5xl font-extrabold text-forest leading-tight">{t(LANG, 'heroTitle')}</h1>
          <p className="mt-4 text-slate-600 text-lg leading-relaxed">{t(LANG, 'heroSub')}</p>
        </section>

        <section className="mt-2">
          <Checker lang={LANG} />
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-extrabold text-forest text-center">{t(LANG, 'howTitle')}</h2>
          <div className="mt-6 grid grid-cols-3 gap-3 text-center">
            {[[t(LANG, 'how1t'), t(LANG, 'how1d')], [t(LANG, 'how2t'), t(LANG, 'how2d')], [t(LANG, 'how3t'), t(LANG, 'how3d')]].map(([title, desc], i) => (
              <div key={i} className="bg-forest-soft rounded-2xl p-4">
                <span className="bg-forest text-white w-9 h-9 rounded-full inline-flex items-center justify-center font-bold">{i + 1}</span>
                <h3 className="mt-3 font-bold text-forest text-sm sm:text-base">{title}</h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-extrabold text-forest text-center">{t(LANG, 'alertsTitle')}</h2>
          <p className="text-center text-slate-500 mt-2 text-sm">Pakistan mein aaj kal chal rahe top scams — in se bacho.</p>
          <div className="mt-6"><Alerts /></div>
        </section>

        <section className="mt-14" id="payment">
          <PaymentsPage lang={LANG} />
        </section>
      </main>

      <footer className="bg-forest text-white mt-16">
        <div className="max-w-3xl mx-auto px-4 py-8 text-sm">
          <p className="font-bold text-lg">SachAI — VeriCheck PK</p>
          <p className="mt-2 text-white/80">{t(LANG, 'footerNote')}</p>
          <p className="mt-3 text-white/60 text-xs">Official sources: bisp.gov.pk · sbp.org.pk · pta.gov.pk · nadra.gov.pk · fbr.gov.pk · fia.gov.pk · who.int</p>
          <p className="mt-2 text-white/60 text-xs">© 2026 SachAI. Made for Pakistan.</p>
        </div>
        <div className="h-1 bg-gold" />
      </footer>
    </div>
  )
}
