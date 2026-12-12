import { useMemo, useState } from 'react';
import { services } from '../data/clinic.js';
import { useBookings } from '../hooks/useBookings.js';
import { cancelBooking } from '../lib/storage.js';
import { filterBookings } from '../lib/find.js';
import { formatLongDate, formatMinutes, formatShortDate } from '../lib/dates.js';

const serviceName = (id) => services.find((s) => s.id === id)?.name ?? id;

// No real login: this is a demo, and localStorage data is not secret anyway.
// A production version would sit behind authentication and a server API.
export default function Admin() {
  const [bookings, refresh] = useBookings();
  const [showCancelled, setShowCancelled] = useState(false);
  const [query, setQuery] = useState('');
  const [when, setWhen] = useState('all');

  const visible = useMemo(() => bookings.filter((b) => showCancelled || b.status !== 'cancelled'), [bookings, showCancelled]);
  const rows = useMemo(
    () => filterBookings(visible, { query, when })
      .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin),
    [visible, query, when]
  );

  function handleCancel(b) {
    if (!window.confirm(`Cancel ${b.name}'s booking on ${formatLongDate(b.date)}?`)) return;
    cancelBooking(b.reference);
    refresh();
  }

  return (
    <section className="section">
      <div className="container">
        <h1>Bookings</h1>

        <div className="filters">
          <input
            type="search"
            placeholder="Find by reference, name or phone"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Find a booking"
          />
          <select value={when} onChange={(e) => setWhen(e.target.value)} aria-label="Which bookings">
            <option value="all">All dates</option>
            <option value="today">Today</option>
            <option value="upcoming">Upcoming</option>
            <option value="past">Past</option>
          </select>
          <label className="check">
            <input type="checkbox" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} />
            Show cancelled
          </label>
        </div>

        {rows.length === 0 ? (
          <p className="muted">
            {bookings.length === 0
              ? 'No bookings yet.'
              : 'No bookings match that search. Clear the box to see them all.'}
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th><th>Time</th><th>Patient</th><th>Phone</th><th>Service</th><th>Status</th><th />
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b.reference} className={b.status === 'cancelled' ? 'is-cancelled' : ''}>
                    <td data-label="Date">{formatLongDate(b.date)}</td>
                    <td data-label="Time">{formatMinutes(b.startMin)}</td>
                    <td data-label="Patient">
                      <div>
                        {b.name}
                        <br /><small className="muted">{b.reference}</small>
                        {b.changes?.length > 0 && (
                          <>
                            <br />
                            <small className="moved">
                              moved from {formatShortDate(b.changes.at(-1).from.date)}, {formatMinutes(b.changes.at(-1).from.startMin)}
                            </small>
                          </>
                        )}
                      </div>
                    </td>
                    <td data-label="Phone">{b.phone}</td>
                    <td data-label="Service">{serviceName(b.serviceId)}</td>
                    <td data-label="Status">{b.status}</td>
                    <td>
                      {b.status !== 'cancelled' && (
                        <button type="button" className="btn btn-small btn-outline" onClick={() => handleCancel(b)}>Cancel</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {bookings.length > 0 && (
          <p className="muted small">
            Showing {rows.length} of {visible.length} {visible.length === 1 ? 'booking' : 'bookings'}
            {!showCancelled && bookings.length > visible.length ? ' (cancelled ones are hidden)' : ''}.
          </p>
        )}
      </div>
    </section>
  );
}
