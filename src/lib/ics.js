// Builds an iCalendar (.ics) file for a booking so a patient can add it to
// their phone calendar. Times are written as "floating" local time (no Z, no
// TZID): the clinic is in Cairo and so is the appointment, and a floating time
// shows up at the same wall-clock hour wherever the calendar app opens it.

const pad = (n) => String(n).padStart(2, '0');

// '2026-12-20' + 870 minutes -> '20261220T143000'
export function icsDateTime(dateKey, minutes) {
  const [y, m, d] = dateKey.split('-');
  return `${y}${m}${d}T${pad(Math.floor(minutes / 60))}${pad(minutes % 60)}00`;
}

// Escapes the characters iCalendar treats as separators in text values.
export function escapeText(text) {
  return String(text)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

// Lines longer than 75 bytes must be folded: break and continue with a space.
export function foldLine(line) {
  if (line.length <= 75) return line;
  const parts = [line.slice(0, 75)];
  for (let i = 75; i < line.length; i += 74) parts.push(` ${line.slice(i, i + 74)}`);
  return parts.join('\r\n');
}

export function buildIcs({ booking, service, clinic, now = new Date() }) {
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Nile Smile Dental demo//Booking//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${booking.reference}@nile-smile-demo`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${icsDateTime(booking.date, booking.startMin)}`,
    `DTEND:${icsDateTime(booking.date, booking.startMin + booking.durationMin)}`,
    `SUMMARY:${escapeText(`${service.name} at ${clinic.name}`)}`,
    `LOCATION:${escapeText(clinic.address)}`,
    `DESCRIPTION:${escapeText(`Booking reference ${booking.reference}. To change it, call ${clinic.phone}.`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}
