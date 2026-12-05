import { useState } from 'react'
import { signIn, signUp } from '../lib/store.js'
import { t } from '../lib/i18n.js'

export default function AuthModal({ lang, mode, onClose, onAuth }) {
  const [isLogin, setIsLogin] = useState(mode !== 'signup')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  function submit(e) {
    e.preventDefault()
    setError('')
    if (!email.includes('@') || password.length < 6) {
      setError('Enter a valid email and a password of at least 6 characters.')
      return
    }
    const res = isLogin ? signIn(email, password) : signUp(email, password, name)
    if (res.error) { setError(res.error); return }
    onAuth(res.user)
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-bold text-slate-800">{isLogin ? t(lang, 'login') : t(lang, 'signup')}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-2xl leading-none">×</button>
        </div>
        <form onSubmit={submit} className="mt-4 space-y-3">
          {!isLogin && (
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name"
              className="w-full border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          )}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email"
            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 6 characters)"
            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" className="w-full bg-teal-600 hover:bg-teal-700 text-white font-semibold py-3 rounded-xl">
            {isLogin ? t(lang, 'login') : t(lang, 'signup')}
          </button>
        </form>
        <button
          onClick={() => alert(t(lang, 'googleNote'))}
          className="mt-3 w-full border border-slate-300 hover:bg-slate-50 font-medium py-3 rounded-xl text-slate-700">
          Continue with Google
        </button>
        <p className="mt-3 text-xs text-slate-500">{t(lang, 'googleNote')}</p>
        <button onClick={() => setIsLogin(!isLogin)} className="mt-2 text-sm text-teal-700 underline">
          {isLogin ? 'No account yet? Sign up' : 'Already have an account? Log in'}
        </button>
      </div>
    </div>
  )
}
