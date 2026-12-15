import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildIcs, escapeText, foldLine, icsDateTime } from './ics.js';

const clinic = { name: 'Nile Smile Dental', address: '14 Road 9, Maadi, Cairo, Egypt', phone: '+20 2 2345 6789' };
const service = { name: 'Teeth Cleaning' };
const booking = { reference: 'NSD-ABC234', date: '2026-12-20', startMin: 14 * 60 + 30, durationMin: 45 };
const now = new Date(Date.UTC(2026, 11, 15, 8, 0, 0));

test('formats local date and time without a timezone shift', () => {
  assert.equal(icsDateTime('2026-12-20', 14 * 60 + 30), '20261220T143000');
  assert.equal(icsDateTime('2026-01-05', 10 * 60), '20260105T100000');
});

test('escapes commas, semicolons, backslashes and newlines', () => {
  assert.equal(escapeText('a, b; c\\d\ne'), 'a\\, b\\; c\\\\d\\ne');
});

test('folds long lines at 75 characters with a leading space', () => {
  const folded = foldLine('X'.repeat(160)).split('\r\n');
  assert.equal(folded[0].length, 75);
  assert.ok(folded.slice(1).every((l) => l.startsWith(' ') && l.length <= 75));
  assert.equal(folded.join('').replace(/ /g, ''), 'X'.repeat(160));
});

test('builds an event that ends when the treatment ends', () => {
  const ics = buildIcs({ booking, service, clinic, now });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /\r\nDTSTART:20261220T143000\r\n/);
  assert.match(ics, /\r\nDTEND:20261220T151500\r\n/);
  assert.match(ics, /\r\nUID:NSD-ABC234@nile-smile-demo\r\n/);
  assert.match(ics, /\r\nDTSTAMP:20261215T080000Z\r\n/);
  assert.match(ics, /LOCATION:14 Road 9\\, Maadi\\, Cairo\\, Egypt/);
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
});
