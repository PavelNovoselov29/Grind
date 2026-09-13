// =============================================================
//  Přihlášení přes Google („Sign in with Google").
//
//  Frontend získá od Googlu ID token (JWT) a pošle ho sem. Tady ho
//  ověříme PODPISEM proti veřejným klíčům Googlu — bez toho by kdokoli
//  mohl poslat vymyšlený token a přihlásit se za cizí e-mail.
//
//  Schválně BEZ knihovny google-auth-library: Node 18+ umí z JWK udělat
//  veřejný klíč sám (crypto.createPublicKey) a ověření pak zvládne
//  jsonwebtoken, který už v projektu je.
// =============================================================
import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'

const CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs'
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com']

// Client ID z Google Cloud Console (OAuth 2.0 Client ID, typ "Web application").
// Když chybí, přihlášení Googlem je prostě vypnuté (appka jede dál na heslo).
export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || ''
export const googleEnabled = () => !!GOOGLE_CLIENT_ID

// Klíče Googlu se mění jen občas → držíme je v paměti a obnovujeme podle
// hlavičky Cache-Control (fallback 1 hodina).
let certsCache = { keys: null, expires: 0 }

async function getCerts() {
  if (certsCache.keys && Date.now() < certsCache.expires) return certsCache.keys
  const res = await fetch(CERTS_URL)
  if (!res.ok) throw new Error('Nepodařilo se načíst veřejné klíče Googlu.')
  const body = await res.json()
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') || '')?.[1])
  certsCache = {
    keys: body.keys || [],
    expires: Date.now() + (maxAge > 0 ? maxAge : 3600) * 1000,
  }
  return certsCache.keys
}

// Ověří ID token a vrátí { sub, email, emailVerified, name, picture }.
// Při jakémkoli problému hodí chybu (volající vrátí 401).
export async function verifyGoogleToken(credential) {
  if (!credential || typeof credential !== 'string') {
    throw new Error('Chybí Google token.')
  }
  const decoded = jwt.decode(credential, { complete: true })
  const kid = decoded?.header?.kid
  if (!kid) throw new Error('Neplatný Google token.')

  let keys = await getCerts()
  let jwk = keys.find((k) => k.kid === kid)
  // Klíč neznáme → Google nejspíš rotoval klíče; zahoď cache a zkus znovu.
  if (!jwk) {
    certsCache = { keys: null, expires: 0 }
    keys = await getCerts()
    jwk = keys.find((k) => k.kid === kid)
  }
  if (!jwk) throw new Error('Neznámý podpisový klíč Googlu.')

  const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' })
  const payload = jwt.verify(credential, publicKey, {
    algorithms: ['RS256'],
    audience: GOOGLE_CLIENT_ID, // token musí být vystavený PRO naši appku
    issuer: ISSUERS,
  })

  if (!payload.email) throw new Error('Google účet nemá e-mail.')
  // email_verified=false → e-mail si u Googlu nikdo neověřil, nepustíme dál
  // (jinak by šel „ukrást" cizí účet registrovaný na stejný e-mail).
  if (payload.email_verified === false) {
    throw new Error('Tvůj Google e-mail není ověřený.')
  }

  return {
    sub: payload.sub,
    email: String(payload.email).trim().toLowerCase(),
    emailVerified: payload.email_verified !== false,
    name: payload.name || payload.given_name || '',
    picture: payload.picture || null,
  }
}
