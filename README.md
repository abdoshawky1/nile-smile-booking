# Nile Smile Dental: online booking app

A booking app for a small dental clinic in Cairo. Patients pick a service, a date and a free time slot, and get a reference number. They can move the appointment later and keep the same reference. The clinic sees all bookings in one table and can cancel them.

**Live demo:** https://nile-smile-booking.vercel.app

Link previews use `public/og.jpg` (1200x630) plus the Open Graph tags in `index.html`, so a shared link shows a card rather than a bare URL. The tab icon is `public/favicon.svg`, the same plus mark as the header.

![Home page](docs/home.png)
![Booking flow](docs/booking.png)
![Admin](docs/admin.png)

## The problem

Small clinics often take bookings by phone or WhatsApp. That means missed calls, double bookings and no overview. This app lets patients book themselves any time and stops two people getting the same slot.

## What it does

- Home page: services, prices, working hours, address.
- Booking: choose a service, pick a date, pick an available time, enter name and Egyptian mobile number.
- Confirmation page with a reference number (e.g. `NSD-687Z3H`).
- **Change the time:** from the confirmation page, pick a new date and slot. The reference stays the same, the old time is freed, and the confirmation says where it moved from. Up to two hours before the appointment; after that the page says to call the clinic, and an appointment that has started cannot be moved at all.
- Admin page: all bookings sorted by date, a search box (reference, name or phone) and Today / Upcoming / Past filters, cancel with confirmation, optional view of cancelled ones.
- Works on phones: the calendar, slot grid and admin table all adapt.

## How it works

- **React + Vite + React Router.** Each step is a real route, so back and refresh behave normally.
- **Slot logic is separate from the UI** (`src/lib/slots.js`) and covered by tests. A slot is free only if the whole treatment fits before closing and does not overlap another booking. Back-to-back bookings are allowed.
- **Dates are local `YYYY-MM-DD` strings**, not UTC timestamps, to avoid off-by-one-day bugs.
- **Availability is checked again on save**, so two tabs cannot book the same slot.
- **Rescheduling is a pure function** (`src/lib/reschedule.js`) with its own tests: it keeps the reference and the treatment length, refuses a time that clashes with another booking, refuses a cancelled booking, leaves the booking's own old slot free to keep, refuses a move inside the two-hour notice window or after the appointment has started, and records the move in a `changes` history instead of overwriting the past.
- **Egyptian phone validation** accepts `010...`, `+20 10...` and `0020...` formats and stores one normalized form.
- **Cancelling keeps the record** (status `cancelled`) and frees the slot. A cancelled booking cannot be moved; the page says so and offers a new booking.
- **Finding a booking at the desk** (`src/lib/find.js`): one pure filter behind the search box and the date scope. Phone matching compares digits only, so a number stored as `010 1234 5678` still matches `0101234`, and a two-digit search is treated as too loose to be a phone search.
- **The admin table shows a moved booking** with the time it came from (`moved from 7 Dec, 10:00 AM`), read from the same `changes` history, so the clinic can see what changed without opening anything.
- **Clinic content lives in one file** (`src/data/clinic.js`), so reusing the app for another clinic is mostly editing that file.

## Tradeoffs and what I would do next

- **Data is stored in the browser (localStorage).** Fine for a demo, but bookings are not shared between devices. A real version needs a backend (for example Supabase or a Node API) so the clinic sees patients' bookings.
- **The admin page has no login, and its search runs in the browser.** It can only find bookings this device holds. A real version needs authentication, server-side checks and a server-side search.
- **No SMS or WhatsApp reminders.** The obvious next feature for reducing no-shows. The confirmation page does offer an "Add to calendar" .ics file, but that relies on the patient adding it and their calendar alerting them; it is not a reminder the clinic controls. The file does not update if the booking is later moved, so the patient would need to download it again.
- **Moves are capped and kept on the booking, not in an audit log.** There is no clinic-wide record of who moved what, and nobody is notified when a patient moves an appointment. A real clinic would want both, plus a reminder so a moved booking does not become a missed one.
- **One dentist, one chair.** Multiple dentists would mean availability per dentist.
- **Treatment lengths are my guesses.** Before building more, I would ask a real clinic how long each treatment actually takes and how often it runs late, then add a buffer between bookings so one delay does not push back the whole day.

## Run it locally

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # slot, reschedule, find, calendar file and validation tests
npm run build
```

## Structure

```
src/
  pages/        Home, Booking, Confirmation, Reschedule, Admin
  components/   Calendar, SlotPicker, BookingForm, layout
  lib/          slots, reschedule, errors, dates, validation, storage, reference, ics (+ tests)
  data/         clinic details and services
```
