import React, { useState } from 'react'
import { dateKey, specialties } from '../ui.js'
import {
  useClinic,
  useData,
  useAction,
  Field,
  Pending,
  ErrorText,
  Portrait,
  post,
  go,
} from './shared.jsx'

export function Auth({ page }) {
  const register = page === 'register'
  const [role, setRole] = useState(page === 'staff' ? 'doctor' : 'user')
  const { signedIn } = useClinic(),
    action = useAction()
  function submit(e) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    action.run(async () => {
      await post(role + '/' + (register ? 'register' : 'login'), data)
      signedIn(role)
    })
  }
  return (
    <div className="auth-layout">
      <div className="auth-visual">
        <img src="/assets/consultation.webp" alt="" />
      </div>
      <section className="auth-panel">
        <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
        <p>
          {register
            ? 'Register to book and manage your appointments.'
            : 'Sign in to your Kindwell account.'}
        </p>
        {!register && (
          <div className="segments" aria-label="Account role">
            {[
              ['user', 'Patient'],
              ['doctor', 'Doctor'],
              ['admin', 'Admin'],
            ].map(([value, label]) => (
              <button
                key={value}
                aria-pressed={role === value}
                disabled={action.busy}
                onClick={() => setRole(value)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <form onSubmit={submit}>
          {register && <Field label="Full name" name="name" autoComplete="name" />}
          <Field label="Email address" name="email" type="email" autoComplete="username" />
          <Field
            label="Password"
            name="password"
            type="password"
            minLength={register ? 8 : undefined}
            autoComplete={register ? 'new-password' : 'current-password'}
          />
          {register && <small>Use at least 8 characters.</small>}
          <ErrorText message={action.error} />
          <button className="btn primary full" disabled={action.busy}>
            {action.busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
          </button>
        </form>
        {role === 'user' && (
          <p className="switch-auth">
            {register ? (
              <>
                Already registered? <a href="#signin">Sign in</a>
              </>
            ) : (
              <>
                New to Kindwell? <a href="#register">Create an account</a>
              </>
            )}
          </p>
        )}
      </section>
    </div>
  )
}
export function Profile() {
  const { session } = useClinic()
  const doctor = session.role === 'doctor'
  const query = useData(doctor ? 'doctor/doctor-profile' : 'user/get-profile')
  if (!query.data) return <Pending query={query} />
  const p = doctor ? query.data.profileData : query.data.userData
  return <Details person={p || {}} doctor={doctor} reload={query.reload} />
}
export function Details({ person: p = {}, doctor = false, add = false, reload }) {
  const action = useAction(),
    { notify } = useClinic()
  async function save(form) {
    const data = new FormData(form)
    const address = { line1: data.get('line1')?.trim(), line2: data.get('line2')?.trim() }
    data.delete('line1')
    data.delete('line2')
    const file = data.get('image')
    if (file?.size > 4 * 1024 * 1024) throw Error('Choose an image smaller than 4 MB.')
    if (file && !file.size) data.delete('image')
    if (doctor)
      await post('doctor/doctor-profile-update', {
        fees: Number(data.get('fees')),
        address,
        available: data.get('available') === 'true',
      })
    else {
      data.set('address', JSON.stringify(address))
      await post(add ? 'admin/add-Doctor' : 'user/update-profile', data)
    }
    notify(add ? 'Doctor added to the directory.' : 'Profile saved.')
    if (add) go('manage-doctors')
    else reload()
  }
  return (
    <>
      <div className="heading">
        <h1>{add ? 'Add a doctor' : 'My profile'}</h1>
        {add && <p>Create a directory profile and a doctor sign-in.</p>}
      </div>
      <section className="panel profile-panel">
        {!add && (
          <div className="profile-top">
            <Portrait person={p} large />
            <div>
              <h2>{p.name}</h2>
              <p>{p.email}</p>
            </div>
          </div>
        )}
        <form
          className="grid-form"
          onSubmit={(e) => {
            e.preventDefault()
            const form = e.currentTarget
            action.run(() => save(form))
          }}
        >
          {!doctor && <Field label="Full name" name="name" defaultValue={p.name || ''} />}
          {add && (
            <>
              <Field label="Email address" name="email" type="email" />
              <Field
                label="Initial password"
                name="password"
                type="password"
                minLength={8}
                autoComplete="new-password"
              />
              <Field label="Specialty" name="speciality" list="specialties" />
              <datalist id="specialties">
                {specialties.map((s) => (
                  <option key={s[0]} value={s[0]} />
                ))}
              </datalist>
              <Field label="Qualifications" name="degree" />
              <Field label="Experience" name="experience" placeholder="e.g. 8 years" />
            </>
          )}
          {(add || doctor) && (
            <Field
              label="Consultation fee"
              name="fees"
              defaultValue={p.fees}
              type="number"
              min={0}
              step="0.01"
            />
          )}
          {doctor && (
            <label>
              Booking availability
              <select name="available" defaultValue={String(p.available)}>
                <option value="true">Available</option>
                <option value="false">Unavailable</option>
              </select>
            </label>
          )}
          {!doctor && !add && (
            <>
              <Field
                label="Phone number"
                name="phone"
                defaultValue={p.phone === '0000000' ? '' : p.phone}
                type="tel"
                autoComplete="tel"
              />
              <Field
                label="Date of birth"
                name="dob"
                defaultValue={p.dob?.slice(0, 10)}
                type="date"
                max={dateKey(new Date())}
              />
              <label>
                Gender
                <select
                  name="gender"
                  required
                  defaultValue={p.gender === 'Not Selected' ? '' : p.gender}
                >
                  <option value="">Select gender</option>
                  {[
                    ...new Set([
                      'Female',
                      'Male',
                      'Non-binary',
                      'Prefer not to say',
                      ...(p.gender && p.gender !== 'Not Selected' ? [p.gender] : []),
                    ]),
                  ].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          <Field
            label="Address line 1"
            name="line1"
            defaultValue={p.address?.line1}
            required={add}
            autoComplete="address-line1"
          />
          <Field
            label="Address line 2"
            name="line2"
            defaultValue={p.address?.line2}
            required={false}
            autoComplete="address-line2"
          />
          {add && (
            <label className="wide">
              About the doctor
              <textarea name="about" rows="3" required />
            </label>
          )}
          {!doctor && (
            <label className="wide">
              Profile photo
              <input
                type="file"
                name="image"
                required={add}
                accept="image/jpeg,image/png,image/webp"
              />
              <small>JPEG, PNG or WebP, up to 4 MB.</small>
            </label>
          )}
          <div className="form-actions">
            <ErrorText message={action.error} />
            <button className="btn primary" disabled={action.busy}>
              {action.busy ? 'Saving…' : add ? 'Add doctor' : 'Save changes'}
            </button>
          </div>
        </form>
      </section>
    </>
  )
}
