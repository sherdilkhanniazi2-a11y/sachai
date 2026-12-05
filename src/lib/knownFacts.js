// SachAI — known-facts database.
// Real, checkable facts about Pakistan schemes, banks and official channels.
// Each entry: keywords (English / Roman Urdu / Urdu) that trigger a match,
// the verified truth, and a clickable official source.
export const KNOWN_FACTS = [
  {
    id: 'bisp-8171',
    keywords: ['bisp', 'benazir', '8171', 'بینظیر', 'احساس', 'ehsaas', 'kafalat', 'کفالت'],
    fact: 'BISP payments are checked ONLY through 8171 or bisp.gov.pk. BISP never charges a fee, never asks for OTP/PIN, and never sends payment links.',
    source: 'Benazir Income Support Programme',
    url: 'https://www.bisp.gov.pk'
  },
  {
    id: 'sbp-otp',
    keywords: ['state bank', 'sbp', 'otp', 'pin', 'account block', 'account blocked', 'اکاؤنٹ بند', 'او ٹی پی'],
    fact: 'The State Bank of Pakistan and all banks NEVER ask for your OTP, PIN or password by SMS, call or link. Any message asking for them is a scam.',
    source: 'State Bank of Pakistan',
    url: 'https://www.sbp.org.pk'
  },
  {
    id: 'pta-imei',
    keywords: ['pta', 'imei', 'mobile block', 'sim block', 'موبائل بند', 'سم بند'],
    fact: 'PTA only blocks non-compliant phones via its DIRBS system and the official PTA website. PTA never asks for payment through a random link.',
    source: 'Pakistan Telecommunication Authority',
    url: 'https://www.pta.gov.pk'
  },
  {
    id: 'nadra-cnic',
    keywords: ['nadra', 'cnic', 'شناختی کارڈ', 'nadra.gov.pk'],
    fact: 'NADRA services are only at nadra.gov.pk and official NADRA centres. NADRA never asks you to verify your CNIC through a WhatsApp link.',
    source: 'NADRA',
    url: 'https://www.nadra.gov.pk'
  },
  {
    id: 'fbr-tax',
    keywords: ['fbr', 'tax refund', 'income tax', 'ٹیکس', 'fbr.gov.pk'],
    fact: 'FBR refunds are processed through the official IRIS portal only. FBR never sends refund links by SMS or WhatsApp asking for bank details.',
    source: 'Federal Board of Revenue',
    url: 'https://www.fbr.gov.pk'
  },
  {
    id: 'lottery-prize',
    keywords: ['lottery', 'prize', 'congratulations you won', 'you have won', 'انعام', 'لاٹری', 'جیت گئے', 'mubarak'],
    fact: 'No genuine lottery or prize ever asks the "winner" to pay a fee, tax or delivery charge first. "Pay to receive your prize" is the classic advance-fee scam.',
    source: 'FIA Cybercrime — scam awareness',
    url: 'https://www.fia.gov.pk'
  },
  {
    id: 'army-recruitment',
    keywords: ['pak army', 'join pak army', 'recruitment', 'army job', 'فوج میں بھرتی', 'joinpakarmy'],
    fact: 'Pakistan Army recruitment is ONLY through joinpakarmy.gov.pk and official selection centres. No agent, fee or WhatsApp form can get you selected.',
    source: 'Join Pakistan Army (official)',
    url: 'https://www.joinpakarmy.gov.pk'
  },
  {
    id: 'electricity-bill',
    keywords: ['lesco', 'k-electric', 'iesco', 'electricity bill', 'بجلی کا بل', 'bill discount', 'wapda'],
    fact: 'DISCOs (LESCO, K-Electric, IESCO etc.) never offer bill discounts through random links. Pay only via official apps, banks or the DISCO website.',
    source: 'National Electric Power Regulatory Authority',
    url: 'https://www.nepra.org.pk'
  },
  {
    id: 'crypto-doubling',
    keywords: ['double your money', 'crypto', 'bitcoin double', 'investment return', 'پیسہ دوگنا', 'daily profit 10%', 'guaranteed profit'],
    fact: 'No legitimate investment guarantees doubled money or fixed daily profits. SECP warns that such schemes are Ponzi frauds.',
    source: 'Securities & Exchange Commission of Pakistan',
    url: 'https://www.secp.gov.pk'
  },
  {
    id: 'job-fee',
    keywords: ['job offer', 'visa fee', 'processing fee', 'security fee', 'registration fee', 'job in dubai', 'job in canada', 'نوکر ی', 'ویزا فیس'],
    fact: 'Legitimate employers never ask job seekers to pay a "processing fee" before an offer. Verify overseas jobs with the Bureau of Emigration (BEOE).',
    source: 'Bureau of Emigration & Overseas Employment',
    url: 'https://www.beoe.gov.pk'
  },
  {
    id: 'whatsapp-forward',
    keywords: ['forward to 10', 'forward to 5', 'share with 10', 'آگے بھیجیں', '10 لوگوں کو بھیجیں'],
    fact: 'Messages demanding you forward them to 10 people are chain hoaxes. No government scheme, prize or warning is ever distributed this way.',
    source: 'FIA Cybercrime — hoax alerts',
    url: 'https://www.fia.gov.pk'
  },
  {
    id: 'who-health',
    keywords: ['cure for', 'cancer cure', 'corona cure', 'miracle cure', 'علاج', 'کورونا کا علاج'],
    fact: 'There is no secret "miracle cure" for cancer or viral diseases shared on WhatsApp. Check health claims at who.int or the NIH Pakistan website.',
    source: 'World Health Organization',
    url: 'https://www.who.int'
  },
  {
    id: 'pia-ticket',
    keywords: ['pia', 'free ticket', 'free air ticket', 'مفت ٹکٹ', 'pia.com.pk'],
    fact: 'PIA never gives away free tickets through WhatsApp links. Book only at piac.com.pk or official PIA offices.',
    source: 'Pakistan International Airlines',
    url: 'https://www.piac.com.pk'
  },
  {
    id: 'jazzcash-easypaisa',
    keywords: ['jazzcash', 'easypaisa', 'جاز کیش', 'ایزی پیسہ', 'cashback', 'bonus', 'account upgrade'],
    fact: 'JazzCash and Easypaisa never ask for your MPIN/OTP through a link, and never offer "account upgrade bonuses" via forwarded messages. Use only the official apps.',
    source: 'JazzCash / Easypaisa official apps',
    url: 'https://www.jazzcash.com.pk'
  }
]

export function matchKnownFacts(text) {
  const lower = (text || '').toLowerCase()
  return KNOWN_FACTS.filter((f) =>
    f.keywords.some((k) => lower.includes(k.toLowerCase()))
  )
}
