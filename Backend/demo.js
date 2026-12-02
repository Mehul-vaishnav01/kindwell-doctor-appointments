import mongoose from 'mongoose'
import bcrypt from 'bcrypt'
import { randomBytes } from 'node:crypto'
import doctorModel from './src/models/doctor.model.js'

// This local preview uses a separate database and never contacts payment or upload providers.
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/kindwell_sample'
process.env.PORT = process.env.DEMO_PORT || '4001'
process.env.HOST = '127.0.0.1'
process.env.KINDWELL_DEMO = 'true'
process.env.ADMIN_EMAIL = 'admin@example.test'
process.env.ADMIN_PASSWORD = 'KindwellDemo1'
process.env.JWT_SECRET = randomBytes(32).toString('hex')
process.env.NODE_ENV = 'development'
process.env.CURRENCY = 'INR'
for (const key of [
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'CLOUDINARY_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_SECRET_KEY',
]) {
  process.env[key] = ''
}
await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 })
const password = await bcrypt.hash('KindwellDemo1', 10)
const doctors = [
  [
    'Dr. Ananya Rao',
    'General medicine',
    'MBBS, MD',
    '12 years',
    600,
    'Indiranagar',
    'Ananya provides primary care consultations and follow-up visits.',
  ],
  [
    'Dr. Arjun Mehta',
    'Cardiology',
    'MBBS, DM',
    '15 years',
    900,
    'Jayanagar',
    'Arjun sees adults for heart health consultations and ongoing care.',
  ],
  [
    'Dr. Mira Shah',
    'Dermatology',
    'MBBS, MD',
    '9 years',
    700,
    'Whitefield',
    'Mira offers skin consultations for adults and adolescents.',
  ],
  [
    'Dr. Kabir Sethi',
    'Pediatrics',
    'MBBS, MD',
    '10 years',
    650,
    'Koramangala',
    'Kabir works with children and their families on routine and follow-up care.',
  ],
]
for (const [
  index,
  [name, speciality, degree, experience, fees, area, about],
] of doctors.entries()) {
  const email = 'doctor' + (index + 1) + '@example.test'
  await doctorModel.updateOne(
    { email },
    {
      $setOnInsert: {
        name,
        email,
        password,
        speciality,
        degree,
        experience,
        fees,
        about,
        date: new Date(),
        address: { line1: area, line2: 'Bengaluru' },
        image: '/assets/sample-' + (index + 1) + '.webp',
      },
    },
    { upsert: true },
  )
}
console.log('Local sample clinic at http://127.0.0.1:' + process.env.PORT)
console.log('Sample staff: admin@example.test or doctor1@example.test / KindwellDemo1')
await import('./server.js')
