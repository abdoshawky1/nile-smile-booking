import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVE_CUTOFF_HOURS, moveWindow, reschedule, startsAt } from './reschedule.js';
import { BookingCancelledError, BookingNotFoundError, MoveTooLateError, SlotTakenError } from './errors.js';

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

// A booking later today, to test the notice window.
const soon = { reference: 'NSD-CCCCCC', date: '2026-12-07', startMin: 15 * 60, durationMin: 30, status: 'confirmed', name: 'Hana' };
// Minutes of notice before the 3:00 PM start. Date drops fractional hours, so minutes are explicit.
const notice = (min) => new Date(2026, 11, 7, 15, -min);

test('a move is allowed right up to the notice cutoff', () => {
  const { booking } = reschedule([soon], soon.reference, { date: '2026-12-08', startMin: 10 * 60 }, notice(MOVE_CUTOFF_HOURS * 60));
  assert.equal(booking.date, '2026-12-08');
});

test('inside the notice window the move is refused with a clear reason', () => {
  assert.throws(
    () => reschedule([soon], soon.reference, { date: '2026-12-08', startMin: 10 * 60 }, notice(60)),
    MoveTooLateError,
  );
  assert.match(
    (() => { try { reschedule([soon], soon.reference, { date: '2026-12-08', startMin: 10 * 60 }, notice(60)); } catch (e) { return e.message; } })(),
    /2 hours before they start/,
  );
});

test('an appointment that has started cannot be moved', () => {
  assert.throws(
    () => reschedule([soon], soon.reference, { date: '2026-12-08', startMin: 10 * 60 }, notice(-60)),
    MoveTooLateError,
  );
  assert.equal(moveWindow(soon, notice(-60)).reason, 'started');
});

test('keeping the same time is still a no-op inside the window', () => {
  const { booking } = reschedule([soon], soon.reference, { date: soon.date, startMin: soon.startMin }, notice(30));
  assert.equal(booking, soon);
});

test('moveWindow reads the cutoff from the appointment start', () => {
  assert.equal(moveWindow(soon, notice(180)).allowed, true);
  assert.equal(moveWindow(soon, notice(120)).allowed, true); // exactly at the cutoff
  assert.equal(moveWindow(soon, notice(114)).allowed, false);
  assert.equal(startsAt(soon).getHours(), 15);
});
