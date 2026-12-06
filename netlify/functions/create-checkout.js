// Netlify Function: POST /.netlify/functions/create-checkout
// Creates a Stripe Checkout session for Pro / Business plans.
// If STRIPE_SECRET_KEY is not configured, returns a clear 503 message
// (frontend shows the JazzCash/EasyPaisa fallback) — never a fake success.

const PRICES = {
  pro: { pkr: 999, usd: 4.99, name: 'SachAI Pro — Monthly' },
  business: { pkr: 2999, usd: 14.99, name: 'SachAI Business — Monthly' }
}

// SECURITY (Dec 2026 audit): CORS locked to the live site only, and
// success/cancel URLs are hardcoded to that origin. The old code built them
// from the request's `origin` header, so an attacker could redirect a payer
// to a fake success page after checkout.
const ALLOWED_ORIGIN = 'https://sachai-75bh.netlify.app'

export async function handler(event) {
  const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': ALLOWED_ORIGIN, Vary: 'Origin' }
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'POST only' }) }
  }
  const secret = process.env.STRIPE_SECRET_KEY
  if (!secret) {
    return { statusCode: 503, headers, body: JSON.stringify({ error: 'Stripe is not configured yet. Set STRIPE_SECRET_KEY in Netlify environment variables, or pay with JazzCash / EasyPaisa on the Payments page.' }) }
  }
  let body = {}
  try { body = JSON.parse(event.body || '{}') } catch { /* ignore */ }
  const plan = PRICES[body.plan] ? body.plan : 'pro'
  const currency = body.currency === 'pkr' ? 'pkr' : 'usd'
  const price = PRICES[plan]
  const amount = currency === 'pkr' ? price.pkr * 100 : Math.round(price.usd * 100)

  const origin = ALLOWED_ORIGIN
  const params = new URLSearchParams({
    'payment_method_types[0]': 'card',
    mode: 'payment',
    'line_items[0][price_data][currency]': currency,
    'line_items[0][price_data][product_data][name]': price.name,
    'line_items[0][price_data][unit_amount]': String(amount),
    'line_items[0][quantity]': '1',
    success_url: `${origin}/#/dashboard?payment=success&plan=${plan}`,
    cancel_url: `${origin}/#/pricing?payment=cancelled`,
    'metadata[plan]': plan
  })

  try {
    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
      signal: AbortSignal.timeout(15000)
    })
    const data = await res.json()
    if (!res.ok) {
      return { statusCode: 502, headers, body: JSON.stringify({ error: 'Stripe error: ' + (data.error?.message || 'unknown') }) }
    }
    return { statusCode: 200, headers, body: JSON.stringify({ url: data.url }) }
  } catch (e) {
    return { statusCode: 502, headers, body: JSON.stringify({ error: 'Could not reach Stripe: ' + e.message }) }
  }
}
