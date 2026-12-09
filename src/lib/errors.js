// Typed errors, so callers can tell "somebody took that slot" apart from
// "that booking does not exist" without matching on message strings.
export class SlotTakenError extends Error {}
export class BookingNotFoundError extends Error {}
export class BookingCancelledError extends Error {}
export class MoveTooLateError extends Error {}
