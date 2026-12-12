import { toDateKey } from './dates.js';
import { startsAt } from './reschedule.js';

// Finding a booking at the desk: by reference, name or phone, and by when.
// Pure, so the desk search can be tested without rendering the table.

export const WHEN = ['all', 'today', 'upcoming', 'past'];

// Digits only, so a number stored as "010 1234 5678" still matches "0101234".
const digits = (value) => String(value ?? '').replace(/\D/g, '');

export function matchesQuery(booking, query) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return true;
  if (booking.reference.toLowerCase().includes(q)) return true;
  if (booking.name.toLowerCase().includes(q)) return true;
  // Two digits would match half the phone book, so a phone search needs three.
  const qDigits = digits(q);
  return qDigits.length >= 3 && digits(booking.phone).includes(qDigits);
}

export function matchesWhen(booking, when, now = new Date()) {
  if (when === 'today') return booking.date === toDateKey(now);
  if (when === 'upcoming') return startsAt(booking) >= now;
  if (when === 'past') return startsAt(booking) < now;
  return true;
}

export function filterBookings(bookings, { query = '', when = 'all' } = {}, now = new Date()) {
  return bookings.filter((b) => matchesQuery(b, query) && matchesWhen(b, when, now));
}
