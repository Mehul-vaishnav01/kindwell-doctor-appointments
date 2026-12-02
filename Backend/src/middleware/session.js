import { defaultTimeZone } from '../../../shared/booking.mjs'
import jwt from 'jsonwebtoken'

export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
}

export function signOut(req, res) {
  res.clearCookie('token', cookieOptions).sendStatus(204)
}

function session(req) {
  if (!req.cookies.token) return null
  try {
    const claims = jwt.verify(req.cookies.token, process.env.JWT_SECRET)
    if (claims.role === 'admin' && claims.email === process.env.ADMIN_EMAIL) return claims
    if (['user', 'doctor'].includes(claims.role) && claims.id) return claims
  } catch {
    // Expired sessions return visitors to the sign-in screen.
  }
  return null
}

export function getSession(req, res) {
  res.set('Cache-Control', 'no-store').json({
    role: session(req)?.role ?? null,
    currency: process.env.CURRENCY || 'INR',
    timeZone: process.env.CLINIC_TIMEZONE || defaultTimeZone,
    demo: process.env.KINDWELL_DEMO === 'true',
    paymentsEnabled: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
  })
}
