import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reschedule } from './reschedule.js';
import { BookingCancelledError, BookingNotFoundError, SlotTakenError } from './errors.js';

const monday = '2026-12-07';
const tuesday = '2026-12-08';
const farBefore = new Date(2026, 11, 1, 9, 0);

const mine = { reference: 'NSD-AAAAAA', date: monday, startMin: 10 * 60, durationMin: 60, status: 'confirmed', name: 'Nour' };
const other = { reference: 'NSD-BBBBBB', date: monday, startMin: 12 * 60, durationMin: 30, status: 'confirmed', name: 'Sam' };

test('moves the booking and keeps its reference, duration and details', () => {
  const { bookings, booking } = reschedule([mine, other], mine.reference, { date: tuesday, startMin: 15 * 60 }, farBefore);
  assert.equal(booking.reference, 'NSD-AAAAAA');
  assert.equal(booking.date, tuesday);
  assert.equal(booking.startMin, 15 * 60);
  assert.equal(booking.durationMin, 60);
  assert.equal(booking.name, 'Nour');
  assert.equal(bookings.length, 2);
  assert.equal(bookings.find((b) => b.reference === mine.reference).date, tuesday);
});

test('records where it came from, and the input list is untouched', () => {
  const original = [mine, other];
  const { booking } = reschedule(original, mine.reference, { date: tuesday, startMin: 15 * 60 }, farBefore);
  assert.deepEqual(booking.changes, [{ from: { date: monday, startMin: 10 * 60 }, to: { date: tuesday, startMin: 15 * 60 }, at: farBefore.toISOString() }]);
  assert.equal(original[0].date, monday);
  assert.equal(original[0].changes, undefined);
});

test('a second move appends to the history instead of replacing it', () => {
  const first = reschedule([mine], mine.reference, { date: tuesday, startMin: 15 * 60 }, farBefore).bookings;
  const { booking } = reschedule(first, mine.reference, { date: monday, startMin: 16 * 60 }, farBefore);
  assert.equal(booking.changes.length, 2);
  assert.deepEqual(booking.changes.at(-1).from, { date: tuesday, startMin: 15 * 60 });
});

test('keeping the same time is a no-op: same object, no history entry', () => {
  const { bookings, booking } = reschedule([mine], mine.reference, { date: monday, startMin: 10 * 60 }, farBefore);
  assert.equal(booking, mine);
  assert.equal(bookings[0], mine);
  assert.equal(booking.changes, undefined);
});

test('another booking still blocks the new time', () => {
  assert.throws(
    () => reschedule([mine, other], mine.reference, { date: monday, startMin: 12 * 60 }, farBefore),
    SlotTakenError,
  );
});

test('a move by 30 minutes into its own old slot is allowed', () => {
  // 10:00-11:00 moving to 10:30-11:30 would overlap itself; it must not block itself.
  const { booking } = reschedule([mine], mine.reference, { date: monday, startMin: 10 * 60 + 30 }, farBefore);
  assert.equal(booking.startMin, 10 * 60 + 30);
});

test('unknown references and cancelled bookings are refused', () => {
  assert.throws(() => reschedule([mine], 'NSD-ZZZZZZ', { date: tuesday, startMin: 10 * 60 }, farBefore), BookingNotFoundError);
  const cancelled = { ...mine, status: 'cancelled' };
  assert.throws(() => reschedule([cancelled], mine.reference, { date: tuesday, startMin: 10 * 60 }, farBefore), BookingCancelledError);
});

test('a missing date or time is a programming error, not a silent write', () => {
  assert.throws(() => reschedule([mine], mine.reference, { date: tuesday }, farBefore), TypeError);
});
