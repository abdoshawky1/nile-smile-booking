import { Link, useParams, useSearchParams } from 'react-router-dom';
import { clinic, services, formatPrice } from '../data/clinic.js';
import { findBooking } from '../lib/storage.js';
import { formatLongDate, formatMinutes } from '../lib/dates.js';
import { buildIcs } from '../lib/ics.js';

export default function Confirmation() {
  const { reference } = useParams();
  const [params] = useSearchParams();
  const booking = findBooking(reference);
  // The reschedule page sends people here with ?moved=1, so the heading can say
  // what just happened instead of looking like a brand new booking.
  const justMoved = params.get('moved') === '1';

  // The reference comes from the URL, so it may be mistyped or from another browser.
  if (!booking) {
    return (
      <section className="section">
        <div className="container booking">
          <h1>Booking not found</h1>
          <p className="muted">
            We could not find a booking with reference {reference} on this device.
            Bookings are stored in your browser in this demo.
          </p>
          <Link to="/book" className="btn">Make a booking</Link>
        </div>
      </section>
    );
  }

  const service = services.find((s) => s.id === booking.serviceId);
  const cancelled = booking.status === 'cancelled';
  const lastMove = booking.changes?.at(-1);

  // A Blob download keeps this working with no server: the file is built here.
  function downloadCalendarFile() {
    const ics = buildIcs({ booking, service, clinic });
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${booking.reference}.ics`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="section">
      <div className="container booking">
        <h1>{cancelled ? 'Booking cancelled' : justMoved && lastMove ? 'Your appointment is moved' : 'You are booked in'}</h1>
        <p className="reference">Reference: <strong>{booking.reference}</strong></p>
        <dl className="details">
          <div><dt>Service</dt><dd>{service.name} ({formatPrice(service.priceEgp)})</dd></div>
          <div><dt>Date</dt><dd>{formatLongDate(booking.date)}</dd></div>
          <div><dt>Time</dt><dd>{formatMinutes(booking.startMin)} to {formatMinutes(booking.startMin + booking.durationMin)}</dd></div>
          <div><dt>Name</dt><dd>{booking.name}</dd></div>
          <div><dt>Phone</dt><dd>{booking.phone}</dd></div>
          <div><dt>Where</dt><dd>{clinic.address}</dd></div>
        </dl>
        {justMoved && lastMove && (
          <p className="muted">
            It was {formatLongDate(lastMove.from.date)} at {formatMinutes(lastMove.from.startMin)} before.
          </p>
        )}
        <p className="muted">Need to change something? You can move it yourself below, or call {clinic.phone} and quote your reference.</p>
        <div className="btn-row">
          {!cancelled && <Link to={`/reschedule/${booking.reference}`} className="btn">Change the time</Link>}
          {!cancelled && <button type="button" className="btn btn-outline" onClick={downloadCalendarFile}>Add to calendar</button>}
          <Link to="/" className="btn btn-outline">Back to home</Link>
        </div>
      </div>
    </section>
  );
}
