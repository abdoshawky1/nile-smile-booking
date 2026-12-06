import { isSlotFree } from './slots.js';
import { BookingCancelledError, BookingNotFoundError, SlotTakenError } from './errors.js';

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
