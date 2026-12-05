// Netlify Function: POST /.netlify/functions/verify
// Runs the same heuristic engine server-side, then optionally enriches with:
//  - Gemini LLM verdict (GEMINI_API_KEY)
//  - Tavily live web search (TAVILY_API_KEY)
//  - Real URL redirect/status fetch
// With zero keys it still returns the full heuristic + URL-scan result.
// It NEVER claims an LLM ran when none did (method label is honest).

import { verifyContent, sanitizeInput, extractUrls } from '../../src/lib/engine.js'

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

async function fetchUrlInfo(rawUrl) {
  try {
    let current = rawUrl
    let status = null
    for (let i = 0; i < 5; i++) {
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
  } catch {
    return { finalUrl: null, status: null, error: 'fetch failed' }
  }
}

async function geminiVerdict(text) {
  const key = process.env.GEMINI_API_KEY
  if (!key) return null
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text:
            `You are a fact-checker for Pakistan. Analyse this claim/message and reply ONLY as JSON: {"scoreDelta": number from -40 to +40, "summary": "one sentence in English"}. Negative = likely fake/scam, positive = likely true. Claim: """${text.slice(0, 2000)}"""` }] }],
          generationConfig: { temperature: 0.2 }
        }),
        signal: AbortSignal.timeout(15000)
      }
    )
    if (!res.ok) return null
    const data = await res.json()
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
    const json = raw.match(/\{[\s\S]*\}/)
    if (!json) return null
    const parsed = JSON.parse(json[0])
    return { scoreDelta: Math.max(-40, Math.min(40, Number(parsed.scoreDelta) || 0)), summary: String(parsed.summary || '').slice(0, 300) }
  } catch { return null }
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
  const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'POST only' }) }
  }
  const ip = (event.headers['x-forwarded-for'] || event.headers['client-ip'] || 'unknown').split(',')[0].trim()
  if (rateLimited(ip)) {
    return { statusCode: 429, headers, body: JSON.stringify({ error: 'Too many requests — please wait a minute and try again.' }) }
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
  const [llm, webSources] = await Promise.all([geminiVerdict(input), tavilySearch(input)])

  const result = verifyContent(input, { urlFetch, llm, webSources })
  return { statusCode: 200, headers, body: JSON.stringify(result) }
}
