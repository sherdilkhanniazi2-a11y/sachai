import { useEffect, useState } from 'react'
import Checker from './components/Checker.jsx'
import Pricing from './components/Pricing.jsx'
import Alerts from './components/Alerts.jsx'
import AuthModal from './components/AuthModal.jsx'
import Dashboard from './components/Dashboard.jsx'
import AdminPanel from './components/AdminPanel.jsx'
import PaymentsPage from './components/PaymentsPage.jsx'
import { getCurrentUser, signOut, integrationStatus, getSubscription } from './lib/store.js'
import { t } from './lib/i18n.js'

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
  const [lang, setLang] = useState('en')
  const [user, setUser] = useState(getCurrentUser())
  const [authOpen, setAuthOpen] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [lastMethod, setLastMethod] = useState('')
  const status = integrationStatus()
  const sub = getSubscription()

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr'
  }, [lang])

  const nav = (path, label, active) => (
    <a key={path} href={'#' + path}
      className={`px-3 py-2 rounded-lg text-sm font-medium ${active ? 'bg-teal-50 text-teal-700' : 'text-slate-600 hover:text-slate-900'}`}>
      {label}
    </a>
  )

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800" key={refreshKey}>
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-2 flex-wrap">
          <a href="#/" className="flex items-center gap-2 font-bold text-xl text-teal-700">
            <span className="bg-teal-600 text-white w-8 h-8 rounded-lg flex items-center justify-center text-base">✓</span>
            SachAI <span className="hidden sm:inline text-xs font-normal text-slate-400">VeriCheck PK</span>
          </a>
          <nav className="flex items-center gap-1 ms-auto flex-wrap">
            {nav('/', t(lang, 'home'), route === '/')}
            {nav('/dashboard', t(lang, 'dashboard'), route === '/dashboard')}
            {nav('/pricing', t(lang, 'pricing'), route === '/pricing')}
            {nav('/payments', t(lang, 'payments'), route === '/payments')}
            {nav('/admin', t(lang, 'admin'), route === '/admin')}
          </nav>
          <button onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-50">
            {lang === 'en' ? 'اردو' : 'English'}
          </button>
          {user ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-600 hidden sm:inline">{user.name}</span>
              <button onClick={() => { signOut(); setUser(null) }} className="text-sm text-slate-600 underline">{t(lang, 'logout')}</button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button onClick={() => setAuthOpen('login')} className="text-sm font-medium text-slate-700 px-3 py-2">{t(lang, 'login')}</button>
              <button onClick={() => setAuthOpen('signup')} className="text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-lg">{t(lang, 'signup')}</button>
            </div>
          )}
        </div>
        <div className="bg-teal-50 border-t border-teal-100">
          <div className="max-w-6xl mx-auto px-4 py-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-teal-800">
            <span>{lastMethod.includes('Gemini') ? t(lang, 'geminiNote') : t(lang, 'heuristicNote')}</span>
            <span>{status.supabase ? t(lang, 'supabaseOn') : t(lang, 'supabaseOff')}</span>
            <span>Plan: <strong className="capitalize">{sub.plan}</strong></span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {route === '/' && (
          <>
            <section className="text-center max-w-3xl mx-auto">
              <p className="text-teal-700 font-semibold">{t(lang, 'tagline')}</p>
              <h1 className="mt-2 text-4xl sm:text-5xl font-bold text-slate-900">{t(lang, 'heroTitle')}</h1>
              <p className="mt-4 text-slate-600 text-lg">{t(lang, 'heroSub')}</p>
            </section>
            <section className="mt-8 max-w-3xl mx-auto">
              <Checker lang={lang} onChecked={(method) => { if (method) setLastMethod(method); setRefreshKey((k) => k + 1) }} />
            </section>
            <section className="mt-16">
              <h2 className="text-2xl font-bold text-slate-900 text-center">{t(lang, 'howTitle')}</h2>
              <div className="mt-6 grid sm:grid-cols-3 gap-4">
                {[[t(lang, 'how1t'), t(lang, 'how1d')], [t(lang, 'how2t'), t(lang, 'how2d')], [t(lang, 'how3t'), t(lang, 'how3d')]].map(([title, desc], i) => (
                  <div key={i} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
                    <span className="bg-teal-600 text-white w-8 h-8 rounded-full inline-flex items-center justify-center font-bold">{i + 1}</span>
                    <h3 className="mt-3 font-semibold text-slate-800">{title}</h3>
                    <p className="mt-1 text-sm text-slate-600">{desc}</p>
                  </div>
                ))}
              </div>
            </section>
            <section className="mt-16">
              <h2 className="text-2xl font-bold text-slate-900">{t(lang, 'alertsTitle')}</h2>
              <div className="mt-6"><Alerts /></div>
            </section>
            <section className="mt-16" id="pricing">
              <h2 className="text-2xl font-bold text-slate-900 text-center">{t(lang, 'pricingTitle')}</h2>
              <p className="text-center text-slate-600 mt-2">{t(lang, 'pricingSub')}</p>
              <div className="mt-6"><Pricing lang={lang} /></div>
            </section>
            <section className="mt-16 max-w-3xl mx-auto">
              <h2 className="text-2xl font-bold text-slate-900 text-center">{t(lang, 'faqTitle')}</h2>
              <div className="mt-6 space-y-3">
                {[[t(lang, 'faq1q'), t(lang, 'faq1a')], [t(lang, 'faq2q'), t(lang, 'faq2a')], [t(lang, 'faq3q'), t(lang, 'faq3a')], [t(lang, 'faq4q'), t(lang, 'faq4a')], [t(lang, 'faq5q'), t(lang, 'faq5a')]].map(([q, a], i) => (
                  <details key={i} className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
                    <summary className="font-semibold text-slate-800 cursor-pointer">{q}</summary>
                    <p className="mt-2 text-sm text-slate-600">{a}</p>
                  </details>
                ))}
              </div>
            </section>
          </>
        )}

        {route === '/dashboard' && (
          <section>
            <h1 className="text-2xl font-bold text-slate-900 mb-6">{t(lang, 'dashboard')}</h1>
            <Dashboard lang={lang} />
          </section>
        )}
        {route === '/pricing' && (
          <section>
            <h1 className="text-2xl font-bold text-slate-900 text-center">{t(lang, 'pricingTitle')}</h1>
            <p className="text-center text-slate-600 mt-2 mb-6">{t(lang, 'pricingSub')}</p>
            <Pricing lang={lang} />
          </section>
        )}
        {route === '/payments' && (
          <section>
            <PaymentsPage lang={lang} />
          </section>
        )}
        {route === '/admin' && (
          <section>
            <AdminPanel lang={lang} />
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-16">
        <div className="max-w-6xl mx-auto px-4 py-8 text-sm text-slate-500">
          <p className="font-semibold text-slate-700">SachAI — VeriCheck PK</p>
          <p className="mt-1">{t(lang, 'footerNote')}</p>
          <p className="mt-2">Official sources cited: bisp.gov.pk · sbp.org.pk · pta.gov.pk · nadra.gov.pk · fbr.gov.pk · fia.gov.pk · who.int</p>
          <p className="mt-2">© 2026 SachAI. Made for Pakistan.</p>
        </div>
      </footer>

      {authOpen && (
        <AuthModal lang={lang} mode={authOpen} onClose={() => setAuthOpen(null)}
          onAuth={(u) => { setUser(u); setAuthOpen(null) }} />
      )}
    </div>
  )
}
