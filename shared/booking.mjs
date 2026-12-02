export const defaultTimeZone = 'Asia/Kolkata'

export const consultationTimes = Array.from(
  { length: 16 },
  (_, index) => String(9 + Math.floor(index / 2)).padStart(2, '0') + (index % 2 ? ':30' : ':00'),
)

export function bookingDates(today) {
  const first = Date.parse(today + 'T12:00:00Z')
  return Array.from({ length: 7 }, (_, index) =>
    new Date(first + index * 86400000).toISOString().slice(0, 10),
  )
}

export function clinicClock(timeZone = defaultTimeZone, instant = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return {
    date: values.year + '-' + values.month + '-' + values.day,
    time: values.hour + ':' + values.minute,
  }
}

export function normalizeBooking(date, time) {
  if (typeof date !== 'string' || typeof time !== 'string') return null
  const legacy = date.match(/^(\d{1,2})_(\d{1,2})_(\d{4})$/)
  if (legacy) date = [legacy[3], legacy[2].padStart(2, '0'), legacy[1].padStart(2, '0')].join('-')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const stamp = Date.parse(date + 'T12:00:00Z')
  if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0, 10) !== date) return null
  const clock = time.trim().match(/^(\d{1,2}):([0-5]\d)\s*(am|pm)?$/i)
  if (!clock) return null
  let hour = Number(clock[1])
  if (clock[3]) {
    if (hour < 1 || hour > 12) return null
    hour = (hour % 12) + (clock[3].toLowerCase() === 'pm' ? 12 : 0)
  }
  if (hour > 23) return null
  return { date, time: String(hour).padStart(2, '0') + ':' + clock[2] }
}
export function slotAliases(date, time) {
  const [y, m, d] = date.split('-')
  const [h, minutes] = time.split(':')
  const hour12 = +h % 12 || 12
  const period = +h < 12 ? 'am' : 'pm'
  return {
    dates: [
      ...new Set([
        date,
        ...[d, +d].flatMap((day) => [m, +m].map((month) => [day, month, y].join('_'))),
      ]),
    ],
    // Older records can have padded hours, mixed case, or spaces around the meridiem.
    times: [
      new RegExp(
        '^\\s*(?:0?' +
          Number(h) +
          ':' +
          minutes +
          '|0?' +
          hour12 +
          ':' +
          minutes +
          '\\s*' +
          period +
          ')\\s*$',
        'i',
      ),
    ],
  }
}
