import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react'
import { paths } from '../ui.js'

export const Clinic = createContext(null)
export const useClinic = () => useContext(Clinic)
export function go(route) {
  window.location.hash = route
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  const multipart = body instanceof FormData
  const response = await fetch('/api/' + path, {
    method,
    signal,
    credentials: 'same-origin',
    headers: body && !multipart ? { 'Content-Type': 'application/json' } : {},
    body: body && !multipart ? JSON.stringify(body) : body,
  })
  if (response.status === 204) return {}
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.message || 'The request could not be completed. Please try again.')
    error.status = response.status
    if (response.status === 401 && !path.endsWith('/login') && !path.endsWith('/register')) {
      window.dispatchEvent(new Event('session-check'))
    }
    throw error
  }
  return data
}
export const post = (path, body) => api(path, { method: 'POST', body })
export function useData(path) {
  const [result, setResult] = useState({ loading: true })
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setResult({ loading: true })
    api(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ data })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ error: error.message })
      })
    return () => controller.abort()
  }, [path, version])
  return { ...result, reload: () => setVersion((v) => v + 1) }
}
export function useAction() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const lock = useRef(false)
  async function run(fn) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e.message || 'Something went wrong. Please try again.')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return { busy, error, run }
}
export function Icon({ name, size = 20 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: paths[name] || paths.stethoscope }}
    />
  )
}
export function Portrait({ person = {}, large = false }) {
  const [failed, setFailed] = useState('')
  const name = person.name || 'Doctor'
  const image = person.image || ''
  const safe = /^(https?:\/\/|\/assets\/|data:image\/(png|jpeg|webp);base64,)/i.test(image)
  return (
    <span className={'portrait' + (large ? ' large' : '')}>
      <b>
        {name
          .replace(/^dr\.?\s+/i, '')
          .split(/\s+/)
          .slice(0, 2)
          .map((s) => s[0])
          .join('')}
      </b>
      {safe && image !== failed && (
        <img src={image} alt="" loading="lazy" onError={() => setFailed(image)} />
      )}
    </span>
  )
}
export function Empty({ title, children, symbol = 'calendar' }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name={symbol} size={26} />
      </span>
      <h3>{title}</h3>
      <div>{children}</div>
    </div>
  )
}
export function Pending({ query }) {
  if (query.loading)
    return (
      <p role="status" className="loading">
        Loading…
      </p>
    )
  return (
    <Empty title="Unable to load records" symbol="directory">
      <p>{query.error}</p>
      <button className="btn outline" onClick={query.reload}>
        Try again
      </button>
    </Empty>
  )
}
export function ErrorText({ message }) {
  return message ? (
    <p className="form-error" role="alert">
      {message}
    </p>
  ) : null
}
export function Field({ label, ...props }) {
  return (
    <label>
      {label}
      <input required {...props} />
    </label>
  )
}
export function Dialog({ title, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const node = ref.current
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      aria-labelledby="dialog-title"
    >
      <div className="dialog-head">
        <h2 id="dialog-title">{title}</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Close dialog">
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function useMoney() {
  const { session } = useClinic()
  return useCallback(
    (n) =>
      new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: session.currency || 'INR',
        maximumFractionDigits: 2,
        minimumFractionDigits: 0,
      }).format(n || 0),
    [session.currency],
  )
}
