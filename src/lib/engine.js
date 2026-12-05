// SachAI verification engine — shared logic (frontend + Netlify function).
// Pure, deterministic heuristic scoring. No randomness, no fake "AI" claims.
// Score starts at 50 (neutral) and moves up/down per signal, clamped 0–100.

import { matchKnownFacts } from './knownFacts.js'

export const MAX_INPUT_LENGTH = 5000
export const MAX_URL_LENGTH = 2048

const SUSPICIOUS_TLDS = ['.tk', '.ml', '.ga', '.cf', '.gq', '.xyz', '.top', '.click', '.buzz', '.work', '.live', '.online', '.site', '.fun', '.icu', '.monster', '.cam', '.rest', '.bar', '.loan', '.men', '.date']
const URL_SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'cutt.ly', 'shorte.st', 'adf.ly', 'rb.gy', 'shorturl.at', 'rebrand.ly', 'buff.ly', 's.id']
const SCAM_PATH_KEYWORDS = ['bisp', 'ehsaas', '8171', 'benazir', 'prize', 'lottery', 'free-money', 'freemoney', 'bank-verify', 'verify-account', 'jazzcash-bonus', 'easypaisa-bonus', 'claim-now', 'win-', 'reward', 'cashback', 'urgent-verify', 'suspended', 'blocked-account', 'kyc-update', 'tax-refund']
const TRUSTED_DOMAINS = ['gov.pk', 'edu.pk', 'bisp.gov.pk', 'sbp.org.pk', 'pta.gov.pk', 'nadra.gov.pk', 'fbr.gov.pk', 'fia.gov.pk', 'who.int', 'un.org', 'bbc.com', 'dawn.com', 'geo.tv', 'tribune.com.pk', 'arynews.tv', 'reuters.com', 'apnews.com', 'aljazeera.com']

export function sanitizeInput(raw) {
  if (typeof raw !== 'string') return ''
  // Strip HTML tags and control characters, trim, cap length.
  return raw.replace(/<[^>]*>/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, MAX_INPUT_LENGTH)
}

export function extractUrls(text) {
  const matches = (text || '').match(/https?:\/\/[^\s<>"')]+|www\.[^\s<>"')]+/gi) || []
  return [...new Set(matches.map((u) => (u.startsWith('http') ? u : 'https://' + u)))].slice(0, 5)
}

function isTrustedDomain(host) {
  const h = host.toLowerCase()
  return TRUSTED_DOMAINS.some((d) => h === d || h.endsWith('.' + d))
}

function analyzeUrl(rawUrl) {
  const signals = []
  let scoreDelta = 0
  let url
  try {
    url = new URL(rawUrl.length > MAX_URL_LENGTH ? rawUrl.slice(0, MAX_URL_LENGTH) : rawUrl)
  } catch {
    signals.push({ text: 'The link is malformed and could not be parsed — do not open it.', weight: -15 })
    return { signals, scoreDelta: -15, host: null }
  }
  const host = url.hostname.toLowerCase()
  const path = (url.pathname + url.search).toLowerCase()

  if (url.protocol === 'http:') {
    signals.push({ text: 'Link uses plain HTTP, not HTTPS — no encryption, and login/payment pages on HTTP are unsafe.', weight: -15 })
    scoreDelta -= 15
  } else {
    signals.push({ text: 'Link uses HTTPS (encrypted connection).', weight: 5 })
    scoreDelta += 5
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    signals.push({ text: 'Link points directly to an IP address instead of a domain name — a common phishing trick.', weight: -25 })
    scoreDelta -= 25
  }

  if (host.includes('xn--')) {
    signals.push({ text: 'Domain uses punycode (xn--) — lookalike characters may be impersonating a real brand.', weight: -20 })
    scoreDelta -= 20
  }

  const tld = '.' + host.split('.').pop()
  if (SUSPICIOUS_TLDS.includes(tld)) {
    signals.push({ text: `Domain ends in "${tld}", a top-level domain heavily abused by scam sites.`, weight: -15 })
    scoreDelta -= 15
  }

  const subdomains = host.split('.').length - 2
  if (subdomains >= 3) {
    signals.push({ text: `Unusually many subdomains (${subdomains + 2} parts) — scammers hide the real domain behind subdomains, e.g. real-bank.scam-site.com.`, weight: -10 })
    scoreDelta -= 10
  }

  if (URL_SHORTENERS.some((s) => host === s || host.endsWith('.' + s))) {
    signals.push({ text: 'Shortened link hides the real destination — expand it before trusting it.', weight: -10 })
    scoreDelta -= 10
  }

  const found = SCAM_PATH_KEYWORDS.filter((k) => path.includes(k) || host.includes(k.replace(/-/g, '')))
  if (found.length > 0) {
    signals.push({ text: `Link contains scam-associated words (${found.slice(0, 3).join(', ')}) often used in fake BISP, bank and prize pages.`, weight: -20 })
    scoreDelta -= 20
  }

  if (isTrustedDomain(host)) {
    signals.push({ text: `Domain is an official/trusted source (${host}).`, weight: 20 })
    scoreDelta += 20
  } else if (host.endsWith('.gov.pk')) {
    signals.push({ text: 'Domain is a .gov.pk government domain.', weight: 15 })
    scoreDelta += 15
  }

  if (url.username || url.password) {
    signals.push({ text: 'Link embeds a username/password in the URL — a classic phishing pattern.', weight: -20 })
    scoreDelta -= 20
  }

  return { signals, scoreDelta, host }
}

// Text scam patterns: English, Roman Urdu and Urdu.
const TEXT_PATTERNS = [
  { re: /8171|bisp|benazir|ehsaas|احساس|بینظیر|کفالت/i, weight: -8, text: 'Mentions BISP / 8171 — the most impersonated scheme in Pakistan. Real BISP never charges a fee or sends payment links.' },
  { re: /otp|one[- ]?time password|pin code|او ٹی پی|پن کوڈ/i, weight: -20, skipIfWarning: true, text: 'Asks for OTP or PIN. No bank, JazzCash, Easypaisa or government body ever asks for these.' },
  { re: /account (will be |is )?(blocked|closed|suspended|deactivated)|اکاؤنٹ (بند|بلاک)/i, weight: -12, text: '"Account blocked" threat — a pressure tactic used in bank-alert scams.' },
  { re: /(you have won|congratulations.*won|won .*prize|won .*lottery|جیت گئے|مبارک.*انعام|انعام جیت)/i, weight: -18, text: 'Claims you won a prize or lottery you never entered — the classic advance-fee scam.' },
  { re: /(pay|send|deposit).{0,40}(fee|tax|charges?|processing)|فیس (جمع|ادا)/i, weight: -18, text: 'Asks you to pay a fee/tax first to receive money or a prize. Legitimate prizes never work this way.' },
  { re: /forward to (5|10|15|20)|share with (5|10)|آگے بھیجیں|10 لوگوں کو/i, weight: -15, text: 'Demands forwarding to 10 people — chain-hoax behaviour, not an official announcement.' },
  { re: /double your money|double your bitcoin|crypto doubl|پیسہ دوگنا|daily profit|guaranteed (profit|return|income)/i, weight: -20, text: 'Promises doubled money or guaranteed profits — a Ponzi/investment scam pattern (SECP warning).' },
  { re: /job (offer|in dubai|in canada|in uk)|visa (fee|processing)|نوکر ی|ویزا فیس/i, weight: -10, text: 'Job/visa offer mentioning fees — verify overseas jobs only with BEOE; real employers never charge applicants.' },
  { re: /loan (approved|approval)|instant loan|قرض.*منظور/i, weight: -10, text: 'Instant-loan approval message — loan scams harvest CNIC and upfront "processing" fees.' },
  { re: /(urgent|immediately|within 24 hours|act now|last chance|hurry|فوری|جلدی کریں)/i, weight: -8, text: 'Artificial urgency ("act now", "24 hours") — designed to stop you thinking before clicking.' },
  { re: /cnic|شناختی کارڈ.*نمبر|send your cnic/i, weight: -8, skipIfWarning: true, text: 'Asks for CNIC details — never share CNIC photos or numbers through forwarded links.' },
  { re: /(send|bhejo|transfer).{0,30}(btc|bitcoin|crypto)|bitcoin.{0,25}doubl|doubl.{0,25}(bitcoin|btc|crypto)/i, weight: -20, text: '"Send Bitcoin/crypto and get double back" — a textbook crypto-doubling scam.' },
  { re: /(security fee|registration fee|processing fee).{0,40}(jazzcash|easypaisa|bank|jama|pay|send)|fee.{0,25}(jazzcash|easypaisa).{0,25}(karein|karen|bhejo|send)/i, weight: -18, text: 'Demands an upfront "security / registration fee" via JazzCash/Easypaisa — real employers and prizes never charge one.' },
  { re: /bit\.ly|tinyurl|t\.co\/|goo\.gl|shorturl/i, weight: -8, text: 'Contains a shortened link that hides the real destination.' },
  { re: /03\d{2}[- ]?\d{7}|\+92[- ]?3\d{2}[- ]?\d{7}/, weight: -6, text: 'Contains a Pakistani mobile number — official bodies contact you from short codes (like 8171), not personal numbers.' },
  { re: /[A-Z]{12,}/, weight: -4, text: 'Heavy ALL-CAPS shouting — a common urgency/manipulation marker in viral scam forwards.' },
  { re: /free (money|cash|balance|internet|mb|data)|مفت (پیسے|انٹرنیٹ|بیلنس)/i, weight: -8, text: '"Free money / free balance" bait — used to pull clicks to phishing pages.' }
]

const POSITIVE_PATTERNS = [
  { re: /bisp\.gov\.pk|sbp\.org\.pk|pta\.gov\.pk|nadra\.gov\.pk|fbr\.gov\.pk|fia\.gov\.pk|who\.int|gov\.pk/i, weight: 15, text: 'References an official .gov.pk / institutional source.' },
  { re: /according to (dawn|bbc|reuters|geo|tribune|al jazeera)/i, weight: 10, text: 'Cites a named mainstream news outlet — checkable against that outlet.' }
]

export function verifyContent(rawInput, options = {}) {
  const input = sanitizeInput(rawInput)
  if (!input) {
    return { error: 'Please paste a message, link or text to check.' }
  }

  const evidence = []
  const sources = []
  let score = 50

  // 1. URL analysis
  const urls = extractUrls(input)
  let urlHosts = []
  for (const u of urls) {
    const r = analyzeUrl(u)
    urlHosts.push(r.host)
    for (const s of r.signals) {
      evidence.push({ text: s.text, weight: s.weight })
      score += s.weight
    }
  }
  if (urls.length === 0) {
    evidence.push({ text: 'No link found in the message — checked the text itself.', weight: 0 })
  }

  // 2. Text pattern analysis
  // Warning / advisory messages ("bank NEVER asks for OTP", "OTP mat dein")
  // describe a scam — they are not the scam itself. Do not penalise them
  // for merely mentioning OTP/PIN/CNIC, and treat a matching official fact
  // as confirmation of the warning instead of a risk signal.
  const isWarning = /never (ask|share|send)|do not (share|send|give)|beware|scam (hai|alert)|fraud|خبردار|کبھی.*نہیں|kabhi.{0,25}nahi|nahi (maangta|maangte|poochta|mangta)|مت (دیں|دینا|دو)|نہ (دیں|بتائیں)|احتیاط/i.test(input)
  if (isWarning) {
    evidence.push({ text: 'This reads like a safety warning telling people NOT to share OTP/PIN — not a message asking for them.', weight: 15 })
    score += 15
  }
  let matchedPatterns = 0
  for (const p of TEXT_PATTERNS) {
    if (p.re.test(input)) {
      if (isWarning && p.skipIfWarning) continue
      evidence.push({ text: p.text, weight: p.weight })
      score += p.weight
      matchedPatterns++
    }
  }
  for (const p of POSITIVE_PATTERNS) {
    if (p.re.test(input)) {
      evidence.push({ text: p.text, weight: p.weight })
      score += p.weight
    }
  }
  if (matchedPatterns === 0 && urls.length === 0) {
    evidence.push({ text: 'No known scam patterns detected in the wording, but that alone does not prove it true — cross-check with the official source.', weight: 0 })
  }

  // 3. Known-facts matching (with clickable sources)
  // A fact match on a scam message adds official context (small penalty);
  // on a warning message it CONFIRMS the warning (bonus).
  const facts = matchKnownFacts(input)
  for (const f of facts) {
    const w = isWarning ? 10 : -5
    evidence.push({ text: f.fact, weight: w, source: { name: f.source, url: f.url } })
    score += w
    if (!sources.some((s) => s.url === f.url)) sources.push({ name: f.source, url: f.url })
  }

  // 4. Server-side URL fetch result (passed in from the Netlify function)
  if (options.urlFetch) {
    const f = options.urlFetch
    if (f.finalUrl && f.finalUrl !== urls[0]) {
      evidence.push({ text: `Link redirects to a different address: ${f.finalUrl}. Redirects are a red flag for phishing.`, weight: -15 })
      score -= 15
    }
    if (f.status && f.status >= 400) {
      evidence.push({ text: `Link returned HTTP ${f.status} — the page is dead or blocked.`, weight: -10 })
      score -= 10
    }
    if (f.finalUrl) {
      const r = analyzeUrl(f.finalUrl)
      // Only count NEW negative signals from the redirect target, once.
      for (const s of r.signals) {
        if (s.weight < 0 && !evidence.some((e) => e.text === s.text)) {
          evidence.push({ text: 'Redirect target: ' + s.text, weight: s.weight })
          score += s.weight
        }
      }
    }
  }

  // 5. LLM verdict merge (Gemini/OpenAI via the Netlify function)
  let llm = null
  if (options.llm) {
    llm = options.llm
    score += llm.scoreDelta || 0
    if (llm.summary) evidence.push({ text: 'AI analysis: ' + llm.summary, weight: llm.scoreDelta || 0 })
    for (const s of llm.sources || []) {
      if (!sources.some((x) => x.url === s.url)) sources.push(s)
    }
  }

  // 6. Tavily live sources
  if (options.webSources) {
    for (const s of options.webSources) {
      if (!sources.some((x) => x.url === s.url)) sources.push(s)
    }
    if (options.webSources.length > 0) {
      evidence.push({ text: `Cross-checked against ${options.webSources.length} live web source(s) (see sources below).`, weight: 0 })
    }
  }

  score = Math.max(0, Math.min(100, Math.round(score)))

  let verdict
  if (score <= 30) verdict = 'FAKE / SCAM'
  else if (score <= 55) verdict = 'MISLEADING'
  else if (score >= 80) verdict = 'VERIFIED TRUE'
  else verdict = 'UNVERIFIED'

  const method = options.llm
    ? (options.webSources && options.webSources.length > 0 ? 'Gemini + Web search' : 'Gemini LLM + Heuristic')
    : 'Heuristic + URL scan'

  return {
    input: input.slice(0, 500),
    score,
    verdict,
    method,
    evidence: evidence.slice(0, 20),
    sources: sources.slice(0, 8),
    urls,
    hosts: urlHosts.filter(Boolean),
    llm: llm ? { summary: llm.summary || null } : null,
    checkedAt: new Date().toISOString()
  }
}

export function verdictColor(verdict) {
  if (verdict === 'VERIFIED TRUE') return 'green'
  if (verdict === 'FAKE / SCAM') return 'red'
  if (verdict === 'MISLEADING') return 'amber'
  return 'slate'
}
