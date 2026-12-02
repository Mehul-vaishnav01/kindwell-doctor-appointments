import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { Clinic, Icon, Empty, api, post, go } from './shared.jsx'
import { Directory, DoctorProfile } from './Directory.jsx'
import { Auth, Profile, Details } from './Account.jsx'
import { Appointments, Dashboard, ManageDoctors } from './Visits.jsx'
import './style.css'

const titles = {
  home: 'Find a doctor',
  doctor: 'Doctor profile',
  signin: 'Sign in',
  register: 'Create account',
  staff: 'Staff sign in',
  appointments: 'Appointments',
  profile: 'My profile',
  dashboard: 'Dashboard',
  'manage-doctors': 'Manage doctors',
  'add-doctor': 'Add doctor',
}
const getRoute = () => location.hash.slice(1) || 'home'
const staffRoles = ['doctor', 'admin']
const protectedPages = ['appointments', 'profile', 'dashboard', 'manage-doctors', 'add-doctor']
function Brand() {
  return (
    <a className="brand" href="#home" aria-label="Kindwell home">
      <img src="/assets/mark.svg" alt="" />
      Kindwell
    </a>
  )
}
function App() {
  const [route, setRoute] = useState(getRoute),
    [session, setSession] = useState({ role: null, currency: 'INR' }),
    [ready, setReady] = useState(false)
  const [filters, setFilters] = useState({ search: '', specialty: '', available: false, sort: '' }),
    [booking, setBooking] = useState(null)
  const [message, setMessage] = useState(''),
    [signingOut, setSigningOut] = useState(false),
    [returnTo, setReturnTo] = useState('')
  const noticeTimer = useRef(),
    main = useRef()
  const [page, id] = route.split('/'),
    role = session.role,
    staff = staffRoles.includes(role),
    auth = ['signin', 'register', 'staff'].includes(page)
  const locked = protectedPages.includes(page) && !role
  const forbidden =
    (['manage-doctors', 'add-doctor'].includes(page) && role !== 'admin') ||
    (page === 'dashboard' && !staff) ||
    (page === 'profile' && role === 'admin')
  function notify(msg) {
    setMessage(msg)
    clearTimeout(noticeTimer.current)
    noticeTimer.current = setTimeout(() => setMessage(''), 5500)
  }
  useEffect(() => {
    const update = () => setRoute(getRoute())
    const check = () =>
      api('session')
        .then(setSession)
        .catch(() => {})
        .finally(() => setReady(true))
    check()
    window.addEventListener('hashchange', update)
    window.addEventListener('session-check', check)
    return () => {
      window.removeEventListener('hashchange', update)
      window.removeEventListener('session-check', check)
      clearTimeout(noticeTimer.current)
    }
  }, [])
  useEffect(() => {
    if (!ready) return
    if (locked) {
      setReturnTo(route)
      location.replace(
        '#' + (['dashboard', 'manage-doctors', 'add-doctor'].includes(page) ? 'staff' : 'signin'),
      )
      return
    }
    if (forbidden || (auth && role)) {
      location.replace('#' + (staff ? 'dashboard' : 'home'))
      return
    }
    document.title = (titles[page] || 'Page unavailable') + ' · Kindwell'
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [ready, route, role])
  function requireLogin(next) {
    setReturnTo(next)
    go('signin')
  }
  function signedIn(newRole) {
    const allowedPages = {
      user: ['appointments', 'profile'],
      doctor: ['dashboard', 'appointments', 'profile'],
      admin: ['dashboard', 'appointments', 'manage-doctors', 'add-doctor'],
    }
    const canReturn =
      allowedPages[newRole].includes(returnTo) ||
      (newRole === 'user' && returnTo.startsWith('doctor/'))
    const next = canReturn ? returnTo : newRole === 'user' ? 'home' : 'dashboard'
    setReturnTo('')
    go(next)
    setRoute(next)
    setSession((s) => ({ ...s, role: newRole }))
    notify('Signed in successfully.')
  }
  async function logout() {
    setSigningOut(true)
    try {
      await post('logout')
      setBooking(null)
      setReturnTo('')
      go('home')
      setRoute('home')
      setSession((s) => ({ ...s, role: null }))
      notify('Signed out.')
    } catch (e) {
      notify(e.message)
    } finally {
      setSigningOut(false)
    }
  }
  const nav = staff
    ? [
        ['dashboard', 'Dashboard'],
        ['appointments', 'Appointments'],
        role === 'admin' ? ['manage-doctors', 'Doctors'] : ['profile', 'My profile'],
      ]
    : [
        ['home', 'Find a doctor'],
        ['appointments', 'My appointments'],
        ...(role ? [['profile', 'My profile']] : []),
      ]
  let content
  if (!ready || locked || forbidden || (auth && role))
    content = (
      <p role="status" className="loading">
        Loading…
      </p>
    )
  else if (page === 'home') content = <Directory />
  else if (page === 'doctor') content = <DoctorProfile key={id} id={id} />
  else if (auth) content = <Auth key={page} page={page} />
  else if (page === 'appointments') content = <Appointments />
  else if (page === 'dashboard') content = <Dashboard />
  else if (page === 'profile') content = <Profile />
  else if (page === 'manage-doctors') content = <ManageDoctors />
  else if (page === 'add-doctor') content = <Details add />
  else
    content = (
      <Empty title="Page unavailable">
        <a href="#home">Find a doctor</a>
      </Empty>
    )
  return (
    <Clinic.Provider
      value={{ session, booking, setBooking, filters, setFilters, notify, requireLogin, signedIn }}
    >
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          main.current?.focus()
        }}
      >
        Skip to content
      </a>
      <header className="top">
        <div className="top-inner">
          <Brand />
          <nav aria-label="Main navigation">
            {nav.map(([to, label]) => (
              <a
                key={to}
                href={'#' + to}
                aria-current={
                  page === to || (to === 'home' && page === 'doctor') ? 'page' : undefined
                }
              >
                {label}
              </a>
            ))}
          </nav>
          {role ? (
            <button className="btn outline account" disabled={signingOut} onClick={logout}>
              <Icon name="logout" size={17} />
              Sign out
            </button>
          ) : (
            <a className="btn primary account" href="#signin">
              <Icon name="user" size={17} />
              Sign in
            </a>
          )}
        </div>
      </header>
      <main ref={main} id="main" tabIndex="-1">
        {content}
      </main>
      <footer>
        <div className="foot">
          <Brand />
          <span>Doctor appointment booking</span>
          {!role && (
            <a className="staff-link" href="#staff">
              Staff sign in
            </a>
          )}
        </div>
      </footer>
      <div className={'notice ' + (message ? 'show' : '')} role="status" aria-live="polite">
        {message}
      </div>
    </Clinic.Provider>
  )
}
createRoot(document.querySelector('#root')).render(<App />)
