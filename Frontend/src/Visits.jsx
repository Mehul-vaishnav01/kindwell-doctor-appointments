import React, { useState } from 'react'
import { prettyDate, prettyTime } from '../ui.js'
import {
  useClinic,
  useAction,
  useData,
  useMoney,
  Icon,
  Portrait,
  Empty,
  Pending,
  Dialog,
  ErrorText,
  post,
} from './shared.jsx'

const statusOf = (a) => (a.cancelled ? 'Cancelled' : a.isCompleted ? 'Completed' : 'Booked')
function snapshot(value) {
  if (typeof value === 'object') return value || {}
  try {
    return JSON.parse(value) || {}
  } catch {
    return {}
  }
}

let checkoutScript
async function checkout(id, notify) {
  const { order, key, paid } = await post('user/payment', { appointmentId: id })
  if (paid) {
    notify('Payment confirmed.')
    return
  }
  if (!window.Razorpay) {
    if (!checkoutScript)
      checkoutScript = new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = 'https://checkout.razorpay.com/v1/checkout.js'
        script.onload = resolve
        script.onerror = () => {
          checkoutScript = null
          script.remove()
          reject(Error('Checkout could not load. Please try again.'))
        }
        document.head.append(script)
      })
    await checkoutScript
  }
  await new Promise((resolve, reject) => {
    const gateway = new window.Razorpay({
      key,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      name: 'Kindwell',
      description: 'Appointment consultation',
      theme: { color: '#176354' },
      modal: { ondismiss: resolve },
      handler: async (response) => {
        try {
          await post('user/verifyRazorpay', response)
          notify('Payment confirmed.')
          resolve()
        } catch {
          reject(
            Error('Payment confirmation is pending. Check the payment status before retrying.'),
          )
        }
      },
    })
    gateway.open()
  })
}
function Visit({ visit: a, reload }) {
  const { session, notify } = useClinic(),
    money = useMoney(),
    action = useAction(),
    payment = useAction()
  const [change, setChange] = useState('')
  const doc = snapshot(a.docData),
    patient = snapshot(a.userData)
  const person = session.role === 'user' ? doc : patient
  const active = statusOf(a) === 'Booked'
  function submit() {
    action.run(async () => {
      const path =
        session.role === 'doctor'
          ? change === 'cancel'
            ? 'mark-cancelled'
            : 'mark-completed'
          : 'cancel-appointment'
      await post(session.role + '/' + path, { appointmentId: a._id })
      setChange('')
      notify('Appointment updated.')
      reload()
    })
  }
  return (
    <article className="appointment">
      <div className="row-who">
        <Portrait person={person} />
        <div>
          <h3>{person.name || (session.role === 'user' ? 'Doctor' : 'Patient')}</h3>
          <small>
            {session.role === 'user'
              ? doc.speciality
              : session.role === 'admin'
                ? doc.name
                : 'Patient consultation'}
          </small>
        </div>
      </div>
      <div className="when">
        <b>{prettyDate(a.slotDate)}</b>
        <small>{prettyTime(a.slotTime)}</small>
      </div>
      <div>
        <b>{money(a.amount)}</b>
        <small>
          {a.payment
            ? 'Paid'
            : a.cancelled
              ? 'No payment due'
              : a.amount === 0
                ? 'No fee'
                : 'Unpaid'}
        </small>
      </div>
      <span className={'status ' + (active ? '' : 'muted')}>{statusOf(a)}</span>
      {reload && (
        <div className="row-actions">
          {session.role === 'user' &&
            !a.cancelled &&
            !a.payment &&
            a.amount > 0 &&
            session.paymentsEnabled && (
              <button
                className="btn outline"
                disabled={payment.busy}
                onClick={() =>
                  payment.run(async () => {
                    await checkout(a._id, notify)
                    reload()
                  })
                }
              >
                Pay online
              </button>
            )}
          {active && session.role === 'doctor' && (
            <button className="btn outline" onClick={() => setChange('complete')}>
              Complete
            </button>
          )}
          {active && (
            <button className="link" onClick={() => setChange('cancel')}>
              Cancel
            </button>
          )}
          <ErrorText message={payment.error} />
        </div>
      )}
      {change && (
        <Dialog
          title={change === 'cancel' ? 'Cancel this appointment?' : 'Complete this appointment?'}
          onClose={() => !action.busy && setChange('')}
        >
          <p>
            {change === 'cancel'
              ? 'The time slot will become available for another patient.'
              : 'This visit will be marked as completed.'}
          </p>
          <ErrorText message={action.error} />
          <div className="dialog-actions">
            <button className="btn outline" disabled={action.busy} onClick={() => setChange('')}>
              Go back
            </button>
            <button
              className={'btn ' + (change === 'cancel' ? 'danger' : 'primary')}
              disabled={action.busy}
              onClick={submit}
            >
              {change === 'cancel' ? 'Cancel appointment' : 'Mark completed'}
            </button>
          </div>
        </Dialog>
      )}
    </article>
  )
}
export function Appointments() {
  const { session } = useClinic(),
    [status, setStatus] = useState('All')
  const query = useData(
    session.role + '/' + (session.role === 'user' ? 'get-appointments' : 'appointments'),
  )
  const list = (query.data?.appointments || [])
    .filter((a) => status === 'All' || statusOf(a) === status)
    .reverse()
  return (
    <>
      <div className="heading">
        <h1>{session.role === 'admin' ? 'Clinic appointments' : 'My appointments'}</h1>
      </div>
      <div className="list-tools">
        <div className="segments">
          {['All', 'Booked', 'Completed', 'Cancelled'].map((s) => (
            <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)}>
              {s}
            </button>
          ))}
        </div>
      </div>
      {!query.data ? (
        <Pending query={query} />
      ) : list.length ? (
        list.map((a) => <Visit key={a._id} visit={a} reload={query.reload} />)
      ) : (
        <Empty
          title={
            status === 'All'
              ? 'No appointments yet'
              : 'No ' + status.toLowerCase() + ' appointments'
          }
        >
          <p>
            {session.role === 'user'
              ? 'Find a doctor and choose a time to book a visit.'
              : 'Appointments matching this view will appear here.'}
          </p>
          {session.role === 'user' && (
            <a className="btn primary" href="#home">
              Find a doctor
            </a>
          )}
        </Empty>
      )}
    </>
  )
}
export function Dashboard() {
  const { session } = useClinic(),
    money = useMoney(),
    query = useData(session.role + '/dashboard')
  if (!query.data) return <Pending query={query} />
  const d = query.data.dashData,
    admin = session.role === 'admin'
  const stats = admin
    ? [
        ['Doctors', d.doctors, 'stethoscope'],
        ['Appointments', d.appointments, 'calendar'],
        ['Patients', d.users, 'user'],
      ]
    : [
        ['Appointments', d.appointments, 'calendar'],
        ['Patients', d.patients, 'user'],
        ['Earnings', money(d.earnings), 'brief'],
      ]
  const list = d.latestAppointments || d.latestAppointmets || []
  return (
    <>
      <div className="heading">
        <h1>{admin ? 'Clinic dashboard' : 'Doctor dashboard'}</h1>
      </div>
      <div className="stats">
        {stats.map(([label, value, sym]) => (
          <div className="panel stat" key={label}>
            <span className="tile-icon sage">
              <Icon name={sym} />
            </span>
            <div>
              <small>{label}</small>
              <strong>{value}</strong>
            </div>
          </div>
        ))}
      </div>
      <div className="section-head">
        <h2>Recent appointments</h2>
        <a className="link" href="#appointments">
          View all
        </a>
      </div>
      {list.length ? (
        list.map((a) => <Visit key={a._id} visit={a} />)
      ) : (
        <Empty title="No appointments yet">
          <p>New appointments will appear here.</p>
        </Empty>
      )}
    </>
  )
}
export function ManageDoctors() {
  const query = useData('doctor/list'),
    action = useAction(),
    { notify } = useClinic()
  return (
    <>
      <div className="section-head heading">
        <h1>Manage doctors</h1>
        <a className="btn primary" href="#add-doctor">
          Add doctor
        </a>
      </div>
      <ErrorText message={action.error} />
      {!query.data ? (
        <Pending query={query} />
      ) : query.data.doctors.length ? (
        query.data.doctors.map((d) => (
          <article className="manage-row" key={d._id}>
            <div className="row-who">
              <Portrait person={d} />
              <div>
                <h3>{d.name}</h3>
                <small>{d.speciality}</small>
              </div>
            </div>
            <span className={'status ' + (d.available ? '' : 'muted')}>
              {d.available ? 'Available' : 'Unavailable'}
            </span>
            <button
              className="btn outline"
              disabled={action.busy}
              onClick={() =>
                action.run(async () => {
                  await post('admin/chnage-avaliblity', { docId: d._id, available: !d.available })
                  notify('Availability updated.')
                  query.reload()
                })
              }
            >
              Mark {d.available ? 'unavailable' : 'available'}
            </button>
          </article>
        ))
      ) : (
        <Empty title="No doctors yet" symbol="stethoscope">
          <p>Add a doctor to open the directory for booking.</p>
        </Empty>
      )}
    </>
  )
}
