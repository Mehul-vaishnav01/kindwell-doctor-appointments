import {
  bookingDates,
  clinicClock,
  consultationTimes,
  normalizeBooking,
} from '../../shared/booking.mjs'
import React, { useEffect, useState, useRef } from 'react'
import { specialties, specialtyOf, dateKey, prettyDate, prettyTime } from '../ui.js'
import {
  useClinic,
  useData,
  useAction,
  useMoney,
  Icon,
  Portrait,
  Empty,
  Pending,
  Dialog,
  ErrorText,
  go,
  post,
} from './shared.jsx'

function DoctorCard({ doctor: d }) {
  const money = useMoney()
  return (
    <article className="doctor-card">
      <a className="card-image" href={'#doctor/' + d._id} aria-label={'View ' + d.name}>
        <Portrait person={d} large />
      </a>
      <div className="card-body">
        <span className={'status ' + (d.available ? '' : 'muted')}>
          {d.available ? 'Available' : 'Unavailable'}
        </span>
        <h3>
          <a href={'#doctor/' + d._id}>{d.name}</a>
        </h3>
        <p className="specialty">{d.speciality}</p>
        <div className="metadata">
          <Icon name="brief" size={16} />
          {d.experience} experience
        </div>
        <div className="card-bottom">
          <div>
            <small>Consultation</small>
            <strong>{money(d.fees)}</strong>
          </div>
          <a className="btn outline" href={'#doctor/' + d._id}>
            View profile
          </a>
        </div>
      </div>
    </article>
  )
}
export function Directory() {
  const query = useData('doctor/list'),
    docs = query.data?.doctors || []
  const { session, filters, setFilters } = useClinic()
  const [input, setInput] = useState(filters.search)
  const section = useRef(null)
  const { search, specialty, available, sort } = filters
  const change = (key, value) => setFilters((f) => ({ ...f, [key]: value }))
  const focusDirectory = () =>
    section.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const needle = search.trim().toLowerCase()
  const list = docs.filter(
    (d) =>
      (!specialty || specialtyOf(d.speciality) === specialty) &&
      (!available || d.available) &&
      [d.name, d.speciality, specialtyOf(d.speciality), d.address?.line1, d.address?.line2]
        .join(' ')
        .toLowerCase()
        .includes(needle),
  )
  if (sort === 'fees') list.sort((a, b) => a.fees - b.fees)
  if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name))
  const options = [
    ...new Set([...specialties.map((s) => s[0]), ...docs.map((d) => specialtyOf(d.speciality))]),
  ].filter(Boolean)
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1>
            Find a doctor.
            <br />
            <em>Feel better.</em>
          </h1>
          <p>
            Find the right specialist and book a time
            <br className="wide-only" /> that works for you.
          </p>
          <form
            className="search-box"
            onSubmit={(e) => {
              e.preventDefault()
              change('search', input)
              focusDirectory()
            }}
          >
            <label className="search-field">
              <Icon name="search" />
              <input
                type="search"
                aria-label="Search doctors, specialties or locations"
                placeholder="Doctor, specialty or location"
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
            </label>
            <button className="btn primary">Search</button>
          </form>
        </div>
        <div className="hero-art">
          <img
            src="/assets/consultation.webp"
            alt="A doctor listening to a patient"
            fetchPriority="high"
          />
        </div>
      </section>
      <section className="specialties">
        <div className="section-head">
          <h2>Browse by specialty</h2>
        </div>
        <div className="tiles">
          {specialties.map(([name, sym, color]) => (
            <button
              key={name}
              className="tile"
              aria-pressed={specialty === name}
              onClick={() => {
                change('specialty', specialty === name ? '' : name)
                focusDirectory()
              }}
            >
              <span className={'tile-icon ' + color}>
                <Icon name={sym} size={26} />
              </span>
              {name}
            </button>
          ))}
        </div>
      </section>
      <section ref={section} className="directory">
        <div className="section-head directory-head">
          <div>
            <h2>Doctor directory</h2>
            <p aria-live="polite">
              {query.data && list.length + ' ' + (list.length === 1 ? 'doctor' : 'doctors')}
              {session.demo ? ' · Sample clinic' : ''}
            </p>
          </div>
          <div className="filters">
            <select
              aria-label="Filter by specialty"
              value={specialty}
              onChange={(e) => change('specialty', e.target.value)}
            >
              <option value="">All specialties</option>
              {options.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <select
              aria-label="Sort doctors"
              value={sort}
              onChange={(e) => change('sort', e.target.value)}
            >
              <option value="">Default order</option>
              <option value="fees">Lowest fee</option>
              <option value="name">Name A–Z</option>
            </select>
          </div>
        </div>
        <div className="filter-line">
          <label className="check-label">
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => change('available', e.target.checked)}
            />
            Available for booking
          </label>
          {(specialty || search || available) && (
            <button
              className="link"
              onClick={() => {
                setInput('')
                setFilters({ search: '', specialty: '', available: false, sort })
              }}
            >
              Clear filters
            </button>
          )}
        </div>
        {!query.data ? (
          <Pending query={query} />
        ) : list.length ? (
          <div className="cards">
            {list.map((d) => (
              <DoctorCard key={d._id} doctor={d} />
            ))}
          </div>
        ) : (
          <Empty
            title={docs.length ? 'No matching doctors' : 'No doctors listed yet'}
            symbol="stethoscope"
          >
            <p>
              {docs.length
                ? 'Try another specialty or clear your filters.'
                : 'Doctors will appear here when the clinic adds their profiles.'}
            </p>
          </Empty>
        )}
      </section>
    </>
  )
}
export function DoctorProfile({ id }) {
  const query = useData('doctor/list')
  if (!query.data) return <Pending query={query} />
  const doctor = query.data.doctors.find((item) => item._id === id)
  if (!doctor)
    return (
      <Empty title="Doctor profile unavailable">
        <a href="#home">Browse doctors</a>
      </Empty>
    )
  return <Booking doc={doctor} refresh={query.reload} />
}
function Booking({ doc, refresh }) {
  const { session, requireLogin, booking, setBooking, notify } = useClinic()
  const money = useMoney(),
    action = useAction(),
    [review, setReview] = useState(false)
  const [instant, setInstant] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setInstant(new Date())
    const timer = setInterval(tick, 15000)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [])
  const now = clinicClock(session.timeZone, instant)
  const dates = bookingDates(now.date)
  const days = dates.map((date) => new Date(date + 'T12:00:00'))
  const reserved = new Set()
  for (const [date, times] of Object.entries(doc.slots_booked || {})) {
    if (!Array.isArray(times)) continue
    for (const value of times) {
      const slot = normalizeBooking(date, value)
      if (slot) reserved.add(slot.date + 'T' + slot.time)
    }
  }
  function isFree(date, time) {
    const key = date + 'T' + time
    return key > now.date + 'T' + now.time && !reserved.has(key)
  }
  const firstOpen = dates.find((date) => consultationTimes.some((time) => isFree(date, time)))
  const selected =
    booking?.id === doc._id && dates.includes(booking.date)
      ? booking
      : { id: doc._id, date: firstOpen || now.date, time: '' }
  const slots = consultationTimes.map((time) => ({ time, disabled: !isFree(selected.date, time) }))
  const valid = slots.some((s) => s.time === selected.time && !s.disabled)
  function confirm() {
    action.run(async () => {
      try {
        await post('user/book-appointment', {
          docId: doc._id,
          slotDate: selected.date,
          slotTime: selected.time,
        })
      } catch (e) {
        if (e.status === 409) {
          setReview(false)
          setBooking({ ...selected, time: '' })
          notify(e.message)
          refresh()
          return
        }
        throw e
      }
      setBooking(null)
      notify('Appointment booked.')
      go('appointments')
    })
  }
  return (
    <>
      <a className="back" href="#home">
        Find a doctor /
      </a>
      <div className="detail-layout">
        <section className="panel bio">
          <Portrait person={doc} large />
          <h1>{doc.name}</h1>
          <p className="specialty">{doc.speciality}</p>
          <p>
            {doc.degree} · {doc.experience} experience
          </p>
          <hr />
          <h3>About the doctor</h3>
          <p>{doc.about}</p>
          <h3>Clinic location</h3>
          <p>
            {[doc.address?.line1, doc.address?.line2].filter(Boolean).join(', ') ||
              'Ask the clinic for directions.'}
          </p>
        </section>
        <section className="panel booking">
          <h2>Book a consultation</h2>
          <p className="fee">
            Consultation fee <strong>{money(doc.fees)}</strong>
          </p>
          {doc.available ? (
            <>
              <h3>Choose a date</h3>
              <div className="dates">
                {days.map((d) => (
                  <button
                    key={dateKey(d)}
                    className="date-option"
                    aria-pressed={dateKey(d) === selected.date}
                    aria-label={prettyDate(dateKey(d))}
                    onClick={() => setBooking({ ...selected, date: dateKey(d), time: '' })}
                  >
                    <small>{d.toLocaleDateString(undefined, { weekday: 'short' })}</small>
                    <b>{d.getDate()}</b>
                    <small>{d.toLocaleDateString(undefined, { month: 'short' })}</small>
                  </button>
                ))}
              </div>
              <h3>Choose a time</h3>
              <p className="hint">Clinic time · {session.timeZone}</p>
              <div className="times">
                {slots.map((s) => (
                  <button
                    key={s.time}
                    aria-pressed={selected.time === s.time}
                    disabled={s.disabled}
                    onClick={() => setBooking({ ...selected, time: s.time })}
                  >
                    {prettyTime(s.time)}
                  </button>
                ))}
              </div>
              {slots.every((s) => s.disabled) && (
                <p>There are no remaining slots for this date. Choose another day.</p>
              )}
              <button
                className="btn primary full"
                disabled={!valid || Boolean(session.role && session.role !== 'user')}
                onClick={() => (session.role ? setReview(true) : requireLogin('doctor/' + doc._id))}
              >
                {session.role && session.role !== 'user'
                  ? 'Patient account required'
                  : 'Continue to booking'}
              </button>
            </>
          ) : (
            <p>This doctor is currently unavailable for booking.</p>
          )}
        </section>
      </div>
      {review && (
        <Dialog title="Confirm your appointment" onClose={() => !action.busy && setReview(false)}>
          <p>
            <strong>{doc.name}</strong>
            <br />
            {doc.speciality}
          </p>
          <div className="summary">
            <p>
              <Icon name="calendar" />
              {prettyDate(selected.date)}
            </p>
            <p>
              <Icon name="clock" />
              {prettyTime(selected.time)}
            </p>
            <p>
              Consultation fee <strong>{money(doc.fees)}</strong>
            </p>
          </div>
          <ErrorText message={action.error} />
          {!valid && (
            <p role="status">This slot has passed. Close this window and choose another time.</p>
          )}
          <button className="btn primary full" disabled={action.busy || !valid} onClick={confirm}>
            {action.busy ? 'Booking…' : 'Confirm booking'}
          </button>
        </Dialog>
      )}
    </>
  )
}
