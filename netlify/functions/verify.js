// Netlify Function: POST /.netlify/functions/verify
// Runs the same heuristic engine server-side, then optionally enriches with:
//  - Gemini LLM verdict (GEMINI_API_KEY)
//  - Tavily live web search (TAVILY_API_KEY)
//  - Real URL redirect/status fetch
// With zero keys it still returns the full heuristic + URL-scan result.
// It NEVER claims an LLM ran when none did (method label is honest).

import { verifyContent, sanitizeInput, extractUrls } from '../../src/lib/engine.js'
import dns from 'node:dns'

// SECURITY (Dec 2026 audit): CORS is locked to the live site only. The old
// `Access-Control-Allow-Origin: *` let any other website call /api/verify
// from its visitors' browsers and burn the Gemini/Tavily quota.
const ALLOWED_ORIGIN = 'https://sachai-75bh.netlify.app'

const RATE = new Map() // ip -> { count, resetAt }
const RATE_LIMIT = 20 // requests per minute per IP
const RATE_WINDOW_MS = 60 * 1000

function rateLimited(ip) {
  const now = Date.now()
  const rec = RATE.get(ip)
  if (!rec || now > rec.resetAt) {
    RATE.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS })
    return false
  }
  rec.count++
  return rec.count > RATE_LIMIT
}

// Best-effort daily cap (MEDIUM-1, partial fix): Netlify Functions are
// stateless, so this Map resets on cold start and can be bypassed by
// rotating IPs. It still stops casual quota abuse. A real daily quota needs
// persistent storage (e.g. Supabase) + login/CAPTCHA — see README.
const DAILY = new Map() // ip -> { date, count }
const DAILY_LIMIT = 100 // checks per IP per day

function dailyLimited(ip) {
  const today = new Date().toISOString().slice(0, 10)
  const rec = DAILY.get(ip)
  if (!rec || rec.date !== today) {
    DAILY.set(ip, { date: today, count: 1 })
    return false
  }
  rec.count++
  return rec.count > DAILY_LIMIT
}

function isPrivateIp(ip) {
  if (!ip) return true
  if (ip.includes(':')) {
    // IPv6: loopback, link-local, unique-local, unspecified
    const l = ip.toLowerCase()
    return l === '::1' || l === '::' || l.startsWith('fe8') || l.startsWith('fe9') || l.startsWith('fea') || l.startsWith('feb') || l.startsWith('fc') || l.startsWith('fd')
  }
  const p = ip.split('.').map(Number)
  if (p.length !== 4 || p.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true
  const [a, b] = p
  return (
    a === 10 || // 10.0.0.0/8
    a === 127 || // 127.0.0.0/8 loopback
    a === 0 || // 0.0.0.0/8
    (a === 169 && b === 254) || // 169.254.0.0/16 link-local incl. cloud metadata
    (a === 172 && b >= 16 && b <= 31) || // 172.16.0.0/12
    (a === 192 && b === 168) || // 192.168.0.0/16
    (a === 100 && b >= 64 && b <= 127) || // 100.64.0.0/10 CGNAT
    (a === 192 && b === 0) || // 192.0.0.0/24
    a >= 224 // multicast + 255.255.255.255
  )
}

// SSRF guard (MEDIUM-3): resolve the host and refuse private/reserved IPs
// (localhost, internal networks, cloud metadata 169.254.169.254) before any
// fetch. Fails closed: if DNS fails, the URL is not fetched.
async function assertPublicUrl(rawUrl) {
  let u
  try { u = new URL(rawUrl) } catch { throw new Error('bad url') }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('only http/https allowed')
  const host = u.hostname.toLowerCase()
  if (host === 'localhost' || host.endsWith('.localhost') || host === '[::1]') throw new Error('private host blocked')
  let addrs
  try { addrs = await dns.promises.lookup(host, { all: true }) } catch { throw new Error('dns failed') }
  if (!addrs || addrs.length === 0 || addrs.some((a) => isPrivateIp(a.address))) throw new Error('private ip blocked')
  return u.toString()
}

async function fetchUrlInfo(rawUrl) {
  try {
    let current = rawUrl
    let status = null
    for (let i = 0; i < 5; i++) {
      current = await assertPublicUrl(current)
      const res = await fetch(current, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(8000) })
      status = res.status
      const loc = res.headers.get('location')
      if (res.status >= 300 && res.status < 400 && loc) {
        current = new URL(loc, current).toString()
        continue
      }
      break
    }
    return { finalUrl: current, status }
  } catch (e) {
    return { finalUrl: null, status: null, error: String(e && e.message ? e.message : 'fetch failed').slice(0, 80) }
  }
}

function parseGeminiJson(raw) {
  // Gemini sometimes wraps JSON in fences or adds text around it.
  // Strip fences, then parse the first balanced {...} block; fall back to
  // regex extraction of the two fields so one stray character never kills
  // the whole LLM verdict.
  const clean = String(raw || '').replace(/```json/gi, '').replace(/```/g, '').trim()
  const start = clean.indexOf('{')
  if (start >= 0) {
    let depth = 0
    for (let i = start; i < clean.length; i++) {
      if (clean[i] === '{') depth++
      else if (clean[i] === '}') {
        depth--
        if (depth === 0) {
          try { return JSON.parse(clean.slice(start, i + 1)) } catch { break }
        }
      }
    }
  }
  const delta = clean.match(/"scoreDelta"\s*:\s*(-?\d+)/)
  const summary = clean.match(/"summary"\s*:\s*"((?:[^"\\]|\\.)*)"/)
  if (delta || summary) {
    return {
      scoreDelta: delta ? Number(delta[1]) : 0,
      summary: summary ? summary[1].replace(/\\"/g, '"') : ''
    }
  }
  return null
}

async function callGemini(text, version, model, key) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/${version}/models/${model}:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text:
          `You are a fact-checker for Pakistan. Analyse this claim/message and reply ONLY as JSON: {"scoreDelta": number from -40 to +40, "summary": "one sentence in English"}. Negative = likely fake/scam, positive = likely true. Claim: """${text.slice(0, 2000)}"""` }] }],
        generationConfig: { temperature: 0.2 }
      }),
      signal: AbortSignal.timeout(8000)
    }
  )
  if (!res.ok) {
    // Capture Google's own error text (safe: it never contains the key).
    let errText = ''
    try { errText = (await res.text()).slice(0, 300) } catch { /* ignore */ }
    return { ok: false, status: 'http-' + res.status, error: errText }
  }
  const data = await res.json()
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
  const parsed = parseGeminiJson(raw)
  if (!parsed) return { ok: false, status: 'no-json' }
  return { ok: true, status: 'ok', verdict: { scoreDelta: Math.max(-40, Math.min(40, Number(parsed.scoreDelta) || 0)), summary: String(parsed.summary || '').slice(0, 300) } }
}

async function listModels(key) {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?pageSize=50&key=${key}`,
      { signal: AbortSignal.timeout(15000) }
    )
    if (!res.ok) return { status: 'http-' + res.status, models: [] }
    const data = await res.json()
    const models = (data.models || []).map((m) => String(m.name || '').replace(/^models\//, '')).filter(Boolean)
    return { status: 'ok', models }
  } catch (e) {
    return { status: 'fetch-error', models: [] }
  }
}

// Returns { verdict, status, attempts?, models? }. Status is safe to expose (never includes the key):
// 'ok' | 'no-key' | 'http-XXX' | 'no-json' | 'bad-json' | 'fetch-error'
async function geminiVerdict(text) {
  const key = process.env.GEMINI_API_KEY
  if (!key) return { verdict: null, status: 'no-key' }
  // Same key lists models fine, but generateContent 404s on some (version, model)
  // pairs — try the known-good combos in order and record each attempt.
  // Dec 2026: Google retired gemini-2.5-flash for new users — its error says
  // to use gemini-3.5-flash-lite. Try the current models first.
  const combos = [
    ['v1beta', 'gemini-3.5-flash-lite'],
    ['v1', 'gemini-3.5-flash-lite'],
    ['v1beta', 'gemini-3-flash-preview'],
    ['v1beta', 'gemini-flash-latest']
  ]
  const attempts = []
  let lastError = ''
  for (const [version, model] of combos) {
    try {
      const r = await callGemini(text, version, model, key)
      attempts.push({ version, model, status: r.ok ? 'ok' : r.status })
      if (r.ok) return { verdict: r.verdict, status: 'ok', attempts }
      console.error('SachAI Gemini', version, model, r.status, r.error || '')
      lastError = r.error || ''
      if (r.status !== 'http-404') return { verdict: null, status: r.status, attempts, error: lastError }
    } catch (e) {
      console.error('SachAI Gemini fetch error', String(e && e.message ? e.message : e).slice(0, 120))
      attempts.push({ version, model, status: 'fetch-error' })
      // Do not stop: a timeout on one combo must not block the next.
    }
  }
  // All combos 404'd — ask the API which models this key/project can use.
  const listed = await listModels(key)
  console.error('SachAI Gemini models list:', listed.status, listed.models.slice(0, 10))
  return { verdict: null, status: 'http-404', attempts, error: lastError, models: listed.models, modelsStatus: listed.status }
}

async function tavilySearch(text) {
  const key = process.env.TAVILY_API_KEY
  if (!key) return []
  try {
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: key, query: text.slice(0, 300), max_results: 5, search_depth: 'basic' }),
      signal: AbortSignal.timeout(15000)
    })
    if (!res.ok) return []
    const data = await res.json()
    return (data.results || []).map((r) => ({ name: r.title || r.url, url: r.url })).filter((s) => s.url)
  } catch { return [] }
}

export async function handler(event) {
  const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': ALLOWED_ORIGIN, Vary: 'Origin' }
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'POST only' }) }
  }
  const ip = (event.headers['x-forwarded-for'] || event.headers['client-ip'] || 'unknown').split(',')[0].trim()
  if (rateLimited(ip)) {
    return { statusCode: 429, headers, body: JSON.stringify({ error: 'Too many requests — please wait a minute and try again.' }) }
  }
  if (dailyLimited(ip)) {
    return { statusCode: 429, headers, body: JSON.stringify({ error: 'Daily check limit reached for this network — please try again tomorrow or upgrade to Pro.' }) }
  }

  let body = {}
  try { body = JSON.parse(event.body || '{}') } catch { /* ignore */ }
  const input = sanitizeInput(body.input || body.text || '')
  if (!input) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Please paste a message, link or text to check.' }) }
  }

  // Real URL redirect/status check (server-side, safe — HEAD only, 5 hops max)
  const urls = extractUrls(input)
  let urlFetch = null
  if (urls.length > 0) urlFetch = await fetchUrlInfo(urls[0])

  // Optional LLM + live search enrichment
  const [g, webSources] = await Promise.all([geminiVerdict(input), tavilySearch(input)])
  const llm = g.verdict

  const result = verifyContent(input, { urlFetch, llm, webSources })
  result.ai = { gemini: g.status, tavily: webSources.length > 0 ? 'ok' : (process.env.TAVILY_API_KEY ? 'no-results' : 'no-key') }
  if (g.models) { result.ai.models = g.models.slice(0, 15); result.ai.modelsStatus = g.modelsStatus }
  if (g.attempts) result.ai.attempts = g.attempts
  if (g.error) result.ai.error = String(g.error).slice(0, 300)
  return { statusCode: 200, headers, body: JSON.stringify(result) }
}
