import { isSlotFree } from './slots.js';
import { BookingCancelledError, BookingNotFoundError, MoveTooLateError, SlotTakenError } from './errors.js';

// How much notice the clinic needs to refill a slot. Inside this window the
// patient has to call, which is what the page tells them.
export const MOVE_CUTOFF_HOURS = 2;

// When the appointment starts, from its local date key and start minute.
export function startsAt(booking) {
  const [y, m, d] = booking.date.split('-').map(Number);
  return new Date(y, m - 1, d, 0, booking.startMin);
}

/**
 * Whether a booking can still be moved online.
 *
 * @returns {{allowed: boolean, reason?: 'started'|'too-late', cutoff?: Date}}
 */
export function moveWindow(booking, now = new Date()) {
  const start = startsAt(booking);
  const cutoff = new Date(start.getTime() - MOVE_CUTOFF_HOURS * 60 * 60 * 1000);
  if (now >= start) return { allowed: false, reason: 'started', cutoff };
  if (now > cutoff) return { allowed: false, reason: 'too-late', cutoff };
  return { allowed: true, cutoff };
}

/**
 * Move an existing booking to another date and/or time, keeping its reference.
 *
 * Pure: takes the booking list and returns a new list, so the rules can be
 * tested without a browser or storage. The moved booking carries a `changes`
 * history, which is what the confirmation page reads to say where it came from.
 *
 * @returns {{bookings: Array, booking: object}}
 */
export function reschedule(bookings, reference, { date, startMin }, now = new Date()) {
  const current = bookings.find((b) => b.reference === reference);
  if (!current) throw new BookingNotFoundError('No booking with that reference.');
  if (current.status === 'cancelled') throw new BookingCancelledError('This booking was cancelled, so it cannot be moved.');
  if (!date || !Number.isInteger(startMin)) throw new TypeError('reschedule needs a date and a start time');

  // Picking the slot it already has is not a change: no write, no history entry.
  if (current.date === date && current.startMin === startMin) {
    return { bookings, booking: current };
  }

  // Too close to the appointment the clinic has to do it by hand.
  const window = moveWindow(current, now);
  if (!window.allowed) {
    throw new MoveTooLateError(
      window.reason === 'started'
        ? 'That appointment has already started, so it cannot be moved.'
        : `Appointments can be moved up to ${MOVE_CUTOFF_HOURS} hours before they start. Call the clinic and they will move it for you.`,
    );
  }

  // Its own old slot must not block it; every other active booking still does.
  const others = bookings.filter((b) => b.reference !== reference && b.status !== 'cancelled');
  if (!isSlotFree(date, startMin, current.durationMin, others, now)) {
    throw new SlotTakenError('That time was just taken. Please pick another slot.');
  }

  const change = {
    from: { date: current.date, startMin: current.startMin },
    to: { date, startMin },
    at: now.toISOString(),
  };
  const moved = { ...current, date, startMin, changes: [...(current.changes ?? []), change] };

  return { bookings: bookings.map((b) => (b.reference === reference ? moved : b)), booking: moved };
}
