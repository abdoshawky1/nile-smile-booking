import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterBookings, matchesQuery, matchesWhen } from './find.js';

const at = (reference, name, phone, date, startMin) => ({ reference, name, phone, date, startMin, durationMin: 30, status: 'confirmed' });

const bookings = [
  at('NSD-AAAAAA', 'Mona Adel', '01012345678', '2026-12-12', 10 * 60),
  at('NSD-BBBBBB', 'Hana Hassan', '01198765432', '2026-12-14', 15 * 60),
  at('NSD-CCCCCC', 'Omar Nabil', '01234567890', '2026-12-10', 12 * 60),
];
const now = new Date(2026, 11, 12, 9, 0); // 12 Dec 2026, 9:00 AM

test('finds by reference, in any case and from a partial code', () => {
  assert.equal(matchesQuery(bookings[0], 'nsd-aaaa'), true);
  assert.equal(matchesQuery(bookings[1], 'BBBB'), true);
  assert.equal(matchesQuery(bookings[0], 'NSD-ZZZ'), false);
});

test('finds by name, ignoring case and padding', () => {
  assert.equal(matchesQuery(bookings[1], '  hana '), true);
  assert.equal(matchesQuery(bookings[1], 'HASSAN'), true);
  assert.equal(matchesQuery(bookings[1], 'Mona'), false);
});

test('finds by phone however it is typed', () => {
  assert.equal(matchesQuery(bookings[0], '0101234'), true);
  assert.equal(matchesQuery(bookings[0], '010 1234 5678'), true);
  assert.equal(matchesQuery(bookings[0], '010-1234'), true);
  assert.equal(matchesQuery(bookings[0], '0199999'), false);
});

test('two digits are not treated as a phone search', () => {
  assert.equal(matchesQuery(bookings[0], '01'), false);
  assert.equal(matchesQuery(bookings[0], ''), true);
});

test('today, upcoming and past compare against the clock', () => {
  assert.equal(matchesWhen(bookings[0], 'today', now), true); // later today
  assert.equal(matchesWhen(bookings[0], 'upcoming', now), true);
  assert.equal(matchesWhen(bookings[0], 'past', now), false);
  assert.equal(matchesWhen(bookings[2], 'past', now), true); // two days ago
  assert.equal(matchesWhen(bookings[1], 'upcoming', now), true);
  assert.equal(matchesWhen(bookings[1], 'today', now), false);
  assert.equal(matchesWhen(bookings[1], 'all', now), true);
});

test('a booking that started an hour ago counts as past', () => {
  const started = at('NSD-DDDDDD', 'Early Bird', '01000000000', '2026-12-12', 8 * 60);
  assert.equal(matchesWhen(started, 'past', now), true);
  assert.equal(matchesWhen(started, 'upcoming', now), false);
  assert.equal(matchesWhen(started, 'today', now), true); // today is a date match, not a clock one
});

test('the filters combine', () => {
  assert.deepEqual(filterBookings(bookings, { when: 'upcoming' }, now).map((b) => b.reference), ['NSD-AAAAAA', 'NSD-BBBBBB']);
  assert.deepEqual(filterBookings(bookings, { query: 'hana', when: 'past' }, now), []);
  assert.equal(filterBookings(bookings, { query: '010' }, now).length, 1);
  assert.equal(filterBookings(bookings, { query: '01' }, now).length, 0); // too short to be a phone search
  assert.equal(filterBookings(bookings, {}, now).length, 3);
});
