import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import mongoose from 'mongoose'
import { bookingDates, clinicClock } from '../../shared/booking.mjs'

// Use a unique disposable database on the local MongoDB service.
test(
  'patient booking, staff workflows, slot collisions and cancellation',
  { timeout: 45000 },
  async () => {
    const database = 'kindwell_test_' + randomUUID().replaceAll('-', '')
    const uri = 'mongodb://127.0.0.1:27017/' + database
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 })
    const child = spawn(process.execPath, ['server.js'], {
      cwd: new URL('../', import.meta.url),
      windowsHide: true,
      env: {
        ...process.env,
        PORT: '0',
        HOST: '127.0.0.1',
        MONGO_URI: uri,
        JWT_SECRET: randomUUID(),
        ADMIN_EMAIL: 'clinic@example.test',
        ADMIN_PASSWORD: 'ClinicTest1',
        KINDWELL_DEMO: 'true',
        NODE_ENV: 'test',
        RAZORPAY_KEY_ID: '',
        RAZORPAY_KEY_SECRET: '',
      },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    try {
      const port = await new Promise((resolve, reject) => {
        child.once('error', reject)
        child.once('exit', (code) => reject(new Error('Test server exited with code ' + code)))
        child.stdout.on('data', (chunk) => {
          const match = String(chunk).match(/running on port (\d+)/)
          if (match) resolve(match[1])
        })
      })
      const base = 'http://127.0.0.1:' + port + '/api/'
      async function request(path, cookie = '', body) {
        const multipart = body instanceof FormData
        const res = await fetch(base + path, {
          method: body === undefined ? 'GET' : 'POST',
          headers: {
            cookie,
            ...(body && !multipart ? { 'Content-Type': 'application/json' } : {}),
          },
          body: multipart ? body : JSON.stringify(body),
        })
        return {
          status: res.status,
          data: await res.json().catch(() => ({})),
          cookie: res.headers.get('set-cookie')?.split(';')[0],
        }
      }
      for (let i = 0; i < 30; i++) {
        if ((await request('health')).status === 200) break
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      const admin = (
        await request('admin/login', '', { email: 'clinic@example.test', password: 'ClinicTest1' })
      ).cookie
      assert.ok(admin)
      const img = await readFile(
        new URL('../../Frontend/public/assets/sample-1.webp', import.meta.url),
      )
      const doctorForm = new FormData()
      for (const [k, v] of Object.entries({
        name: 'Test doctor',
        email: 'doctor@example.test',
        password: 'DoctorTest1',
        speciality: 'General medicine',
        degree: 'MBBS',
        experience: '7 years',
        about: 'Test clinic',
        fees: '450',
        address: '{"line1":"Test clinic"}',
      }))
        doctorForm.set(k, v)
      doctorForm.set('image', new Blob([img], { type: 'image/webp' }), 'portrait.webp')
      assert.equal((await request('admin/add-Doctor', admin, doctorForm)).status, 201)
      const doc = (await request('doctor/list')).data.doctors[0]
      assert.equal(doc.password, undefined)
      assert.equal(doc.about, 'Test clinic')
      assert.equal(doc.email, undefined)
      const doctor = (
        await request('doctor/login', '', { email: 'doctor@example.test', password: 'DoctorTest1' })
      ).cookie
      assert.equal((await request('doctor/doctor-profile', doctor)).data.profileData._id, doc._id)
      const account = {
        name: 'Test patient',
        email: 'patient@example.test',
        password: 'PatientTest1',
      }
      assert.equal((await request('user/register', '', account)).status, 201)
      const patient = (await request('user/login', '', account)).cookie
      assert.equal((await request('session', patient)).data.role, 'user')
      assert.equal((await request('session', patient)).data.paymentsEnabled, false)
      assert.equal((await request('doctor/doctor-profile', patient)).status,403)
      const profile = new FormData()
      for (const [k, v] of Object.entries({
        name: 'Updated patient',
        phone: '5550000000',
        dob: '1990-01-01',
        gender: 'Prefer not to say',
        address: '{"line1":"Test address"}',
      }))
        profile.set(k, v)
      assert.equal((await request('user/update-profile', patient, profile)).status, 200)
      assert.equal(
        (await request('user/get-profile', patient)).data.userData.name,
        'Updated patient',
      )
      const tomorrow = bookingDates(clinicClock().date)[1]
      const slot = { docId: doc._id, slotDate: tomorrow, slotTime: '11:00' }
      const [year, month, day] = tomorrow.split('-')
      const legacy = 'slots_booked.' + [+day, month, year].join('_')
      const doctors = mongoose.connection.collection('doctors')
      const filter = { _id: new mongoose.Types.ObjectId(doc._id) }
      await doctors.updateOne(filter, { $set: { [legacy]: [' 09:30aM '] } })
      assert.equal(
        (await request('user/book-appointment', patient, { ...slot, slotTime: '09:30' })).status,
        409,
      )
      assert.equal((await request('user/get-appointments', patient)).data.appointments.length, 0)
      const reserve = () => request('user/book-appointment', patient, slot)
      assert.deepEqual(
        (await Promise.all([reserve(), reserve()])).map((r) => r.status).sort(),
        [201, 409],
      )
      const appointmentId = (await request('user/get-appointments', patient)).data.appointments[0]
        ._id
      assert.equal((await request('doctor/mark-cancelled', doctor, { appointmentId })).status, 201)
      assert.equal((await request('user/payment', patient, { appointmentId })).status, 409)
      assert.equal((await reserve()).status, 201)
      const completed = (await request('doctor/appointments', doctor)).data.appointments.find(
        (a) => !a.cancelled,
      )
      assert.equal(completed.userData.name, 'Updated patient')
      assert.equal(completed.docData.name, 'Test doctor')
      assert.equal(
        (await request('doctor/mark-completed', doctor, { appointmentId: completed._id })).status,
        201,
      )
      assert.equal(
        (await request('user/cancel-appointment', patient, { appointmentId: completed._id }))
          .status,
        409,
      )
      assert.equal((await request('doctor/dashboard', doctor)).data.dashData.patients, 1)
      assert.equal((await request('doctor/dashboard', doctor)).data.dashData.earnings, 450)
      assert.equal((await request('admin/dashboard', admin)).data.dashData.appointments, 2)
      assert.equal((await request('admin/appointments', admin)).data.appointments.length, 2)
      assert.equal(
        (await request('admin/chnage-avaliblity', admin, { docId: doc._id, available: false }))
          .status,
        201,
      )
      assert.equal((await request('doctor/list')).data.doctors[0].available, false)
      assert.equal(
        (
          await request('doctor/doctor-profile-update', doctor, {
            fees: 500,
            address: { line1: 'New office' },
            available: true,
          })
        ).status,
        201,
      )
      assert.equal((await request('doctor/list')).data.doctors[0].fees, 500)
      for (const [role, cookie] of [
        ['user', patient],
        ['admin', admin],
      ]) {
        const booked = await request('user/book-appointment', patient, {
          ...slot,
          slotTime: '10:00',
        })
        assert.equal(booked.status, 201)
        const a = (await request('user/get-appointments', patient)).data.appointments.find(
          (a) => !a.cancelled && !a.isCompleted,
        )
        assert.equal(
          (await request(role + '/cancel-appointment', cookie, { appointmentId: a._id })).status,
          200,
        )
      }
      const paymentRequest = {appointmentId: completed._id}
      assert.equal((await request('user/payment', patient, paymentRequest)).status, 503)
      await mongoose.connection.collection('appointments').updateOne(
        {_id: new mongoose.Types.ObjectId(completed._id)}, {$set:{payment:true}},
      )
      assert.deepEqual((await request('user/payment', patient, paymentRequest)).data, {paid:true})
      assert.equal((await request('logout', patient, {})).status, 204)
    } finally {
      const closed = once(child, 'exit')
      child.kill()
      if (child.exitCode === null && child.signalCode === null) await closed
      if (mongoose.connection.name === database) await mongoose.connection.dropDatabase()
      await mongoose.disconnect()
    }
  },
)
