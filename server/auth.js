// Autentizace: hashování hesel (bcrypt) + JWT tokeny.
import 'dotenv/config'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

const SECRET = process.env.JWT_SECRET || 'grind-dev-secret'

export function hashPassword(plain) {
  return bcrypt.hash(plain, 10)
}
export function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash)
}

// Token nese id + email + username (aby si frontend složil session).
export function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, username: user.username },
    SECRET,
    { expiresIn: '30d' }
  )
}

// Middleware: ověří Bearer token a naplní req.user = { id, email, username }.
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ error: 'Chybí přihlášení.' })
  try {
    const payload = jwt.verify(token, SECRET)
    req.user = { id: payload.sub, email: payload.email, username: payload.username }
    next()
  } catch {
    return res.status(401).json({ error: 'Neplatný nebo vypršelý token.' })
  }
}

// Tvar session, jaký čeká frontend (stejný jako u Supabase/lokálního režimu).
export function sessionUser(user) {
  return { id: user.id, email: user.email, user_metadata: { username: user.username } }
}
