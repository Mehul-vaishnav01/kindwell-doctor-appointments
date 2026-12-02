export const paths = {
  search: '<circle cx="10.8" cy="10.8" r="6.7"/><path d="m16 16 5 5"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a8 8 0 0 1 16 0v1"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  stethoscope:
    '<path d="M4 3v2m8-2v2M3 4v5a5 5 0 0 0 10 0V4M8 14v2a5 5 0 0 0 10 0v-2"/><circle cx="18" cy="11" r="3"/>',
  heart:
    '<path d="M20.8 5.8a5 5 0 0 0-7.1 0L12 7.5l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21l8.8-8.1a5 5 0 0 0 0-7.1Z"/><path d="M4 12h4l2-3 3 6 2-3h5"/>',
  skin: '<path d="M2 10c4-3 6 2 10 0s6 2 10-1M2 14c4-2 7 2 10 0s7 2 10-1M2 18c4-2 7 2 10 0s7 2 10-1M7 8l1-4m8 4 2-5"/><path d="M5 21h.1m5-1h.1m7 1h.1"/>',
  baby: '<path d="M4 11a8 8 0 0 1 16 0c3 0 3 4 .3 4a8.5 8.5 0 0 1-16.6 0C1 15 1 11 4 11Z"/><path d="M10 3c3-2 6 1 3 3M8 11h.1m7.8 0h.1m-7 4q3 3 6 0"/>',
  brain:
    '<path d="M12 5c-2-5-7-2-6 1-4 0-4 4-3 6-3 3-1 6 2 6 0 4 6 5 7 1 1 4 7 3 7-1 3 0 5-3 2-6 1-2 1-6-3-6 1-3-4-6-6-1Zm0 0v14M6 6q0 3 3 3M5 18q3-1 3-4m10-8q0 3-3 3m4 9q-3-1-3-4"/>',
  bone: '<path d="M5 14 14 5a3.1 3.1 0 1 1 6-1c3 1 3 6-1 6l-9 9c0 4-5 5-6 1-4 0-4-6 1-6Z"/>',
  directory: '<path d="M4 5h16v15H4zM4 9h16"/><path d="M8 13h3m-3 3h7"/>',
  filter: '<path d="M3 6h18M6 12h12M9 18h6"/>',
  leaf: '<path d="M20 3C9 3 4 8 5 14c1 6 12 7 15-11ZM3 21 15 9"/>',
  logout: '<path d="M10 4H4v16h6m1-8h10m-4-4 4 4-4 4"/>',
  brief:
    '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3m-4 5v5m-2.5-2.5h5"/>',
}
export const specialties = [
  ['General medicine', 'stethoscope', 'sage', /general|family|internal medicine/i],
  ['Cardiology', 'heart', 'rose', /cardio/i],
  ['Dermatology', 'skin', 'sand', /dermat/i],
  ['Pediatrics', 'baby', 'lilac', /pa?ediatr/i],
  ['Neurology', 'brain', 'sky', /neurol/i],
  ['Orthopedics', 'bone', 'apricot', /ortho/i],
]
export function specialtyOf(name) {
  return specialties.find((s) => s[3].test(name))?.[0] || name
}
export function dateKey(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
export function prettyTime(time) {
  if (!/^\d\d:\d\d$/.test(time)) return time || ''
  const [h, m] = time.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}
export function prettyDate(date) {
  const legacy = String(date).match(/^(\d{1,2})_(\d{1,2})_(\d{4})$/)
  const parsed = legacy
    ? new Date(+legacy[3], +legacy[2] - 1, +legacy[1])
    : new Date(date + 'T12:00:00')
  return Number.isNaN(+parsed)
    ? String(date || '')
    : parsed.toLocaleDateString(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
}
