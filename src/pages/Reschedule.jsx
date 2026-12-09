import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { clinic, services, formatPrice } from '../data/clinic.js';
import { getSlotsForDay } from '../lib/slots.js';
import { formatLongDate, formatMinutes } from '../lib/dates.js';
import { useBookings } from '../hooks/useBookings.js';
import { rescheduleBooking } from '../lib/storage.js';
import { BookingCancelledError, MoveTooLateError, SlotTakenError } from '../lib/errors.js';
import { MOVE_CUTOFF_HOURS, moveWindow } from '../lib/reschedule.js';
import Calendar from '../components/Calendar.jsx';
import SlotPicker from '../components/SlotPicker.jsx';

// Moving an appointment keeps the reference, so the clinic can still find it
// and the patient has nothing new to write down.
export default function Reschedule() {
  const { reference } = useParams();
  const [bookings, refresh] = useBookings();
  const [date, setDate] = useState(null);
  const [startMin, setStartMin] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const booking = bookings.find((b) => b.reference === reference);
  const service = booking ? services.find((s) => s.id === booking.serviceId) : null;
  const window = booking ? moveWindow(booking) : null;

  // The booking's own slot is left out of the busy list, so it can stay put or
  // shift by half an hour without blocking itself.
  const slots = useMemo(() => {
    if (!booking || !date || booking.status === 'cancelled') return [];
    const active = bookings.filter((b) => b.status !== 'cancelled');
    return getSlotsForDay(date, booking.durationMin, active, new Date(), { ignoreReference: booking.reference });
  }, [bookings, booking, date]);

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

  if (booking.status === 'cancelled') {
    return (
      <section className="section">
        <div className="container booking">
          <h1>This booking was cancelled</h1>
          <p className="muted">
            Reference {booking.reference} is cancelled, so there is nothing to move. You can book a new
            appointment, or call {clinic.phone} if you think this is a mistake.
          </p>
          <Link to="/book" className="btn">Book an appointment</Link>
        </div>
      </section>
    );
  }

  // Too late to move it online: say so plainly and send them to the phone,
  // instead of showing a calendar that would refuse the move at the end.
  if (!window.allowed) {
    const started = window.reason === 'started';
    return (
      <section className="section">
        <div className="container booking">
          <h1>{started ? 'This appointment has already started' : 'Too close to move it online'}</h1>
          <p className="muted">
            {started
              ? `Reference ${booking.reference} was ${formatLongDate(booking.date)} at ${formatMinutes(booking.startMin)}, which is in the past. You can book a new appointment, or call ${clinic.phone}.`
              : `Appointments can be moved up to ${MOVE_CUTOFF_HOURS} hours before they start. Yours starts ${formatLongDate(booking.date)} at ${formatMinutes(booking.startMin)}, so call ${clinic.phone} and the clinic will move it for you.`}
          </p>
          <div className="btn-row">
            {started ? (
              <>
                <Link to="/book" className="btn">Book a new appointment</Link>
                <Link to={`/confirmation/${booking.reference}`} className="btn btn-outline">Back to the booking</Link>
              </>
            ) : (
              <>
                <Link to={`/confirmation/${booking.reference}`} className="btn">Back to the booking</Link>
                <a className="btn btn-outline" href={`tel:${clinic.phone.replace(/[^\d+]/g, '')}`}>Call the clinic</a>
              </>
            )}
          </div>
        </div>
      </section>
    );
  }

  const unchanged = date === booking.date && startMin === booking.startMin;

  function confirmMove() {
    try {
      rescheduleBooking(booking.reference, { date, startMin });
      navigate(`/confirmation/${booking.reference}?moved=1`);
    } catch (err) {
      if (err instanceof SlotTakenError || err instanceof BookingCancelledError || err instanceof MoveTooLateError) {
        setError(err.message);
        setStartMin(null);
        refresh();
        return;
      }
      throw err;
    }
  }

  return (
    <section className="section">
      <div className="container booking">
        <h1>Change your appointment</h1>
        <p className="reference">Reference: <strong>{booking.reference}</strong></p>

        <div className="card current">
          <h2>You are booked in for</h2>
          <p>
            {service.name} ({formatPrice(service.priceEgp)})<br />
            {formatLongDate(booking.date)}, {formatMinutes(booking.startMin)} to{' '}
            {formatMinutes(booking.startMin + booking.durationMin)}
          </p>
          <p className="muted">Nothing changes until you confirm a new time.</p>
        </div>

        <div className="step">
          <h2>1. Pick a new date</h2>
          <Calendar selected={date} onSelect={(key) => { setDate(key); setStartMin(null); setError(''); }} />
        </div>

        {date && (
          <div className="step">
            <h2>2. Pick a new time</h2>
            <p className="muted">{formatLongDate(date)}</p>
            <SlotPicker slots={slots} selected={startMin} onSelect={(m) => { setStartMin(m); setError(''); }} />
          </div>
        )}

        {error && <p className="form-error" role="alert">{error}</p>}

        {date && startMin !== null && (
          <div className="step">
            <p className="summary">
              {unchanged
                ? `That is the time you already have: ${formatLongDate(date)} at ${formatMinutes(startMin)}.`
                : `New time: ${formatLongDate(date)} at ${formatMinutes(startMin)}. Your reference stays ${booking.reference}.`}
            </p>
            <div className="btn-row">
              <button type="button" className="btn" onClick={confirmMove} disabled={unchanged}>
                Confirm the new time
              </button>
              <Link className="btn btn-outline" to={`/confirmation/${booking.reference}`}>Keep my current time</Link>
            </div>
          </div>
        )}

        {!date && <p className="muted">Pick a date to see the free times. Appointments can be moved up to {MOVE_CUTOFF_HOURS} hours before they start; after that, call {clinic.phone}.</p>}
      </div>
    </section>
  );
}
