import { doc, runTransaction } from 'firebase/firestore';
import { db } from './firebase';
import { Booking, Trip } from './types';

/**
 * Changes a booking's status and keeps the trip's seat lists in step, atomically.
 * - Cancelling an active booking gives its seat back to the trip.
 * - Re-activating a cancelled booking (admin only) takes the seat again, if it's still free.
 */
export async function setBookingStatus(booking: Booking, status: Booking['status']) {
  if (!booking.id) throw new Error('Booking has no id');
  const bookingRef = doc(db, 'bookings', booking.id);
  const tripRef = doc(db, 'trips', booking.tripId);

  await runTransaction(db, async (tx) => {
    const bookingSnap = await tx.get(bookingRef);
    const tripSnap = await tx.get(tripRef);
    if (!bookingSnap.exists()) throw new Error('Booking not found');
    const current = bookingSnap.data() as Booking;
    if (current.status === status) return;

    const seat = current.seatNumber;
    const wasActive = current.status !== 'cancelled';
    const willBeActive = status !== 'cancelled';

    if (tripSnap.exists() && wasActive !== willBeActive) {
      const trip = tripSnap.data() as Trip;
      if (willBeActive) {
        if (trip.bookedSeats.includes(seat)) throw new Error(`Seat ${seat} has already been taken by someone else.`);
        tx.update(tripRef, {
          bookedSeats: [...trip.bookedSeats, seat],
          availableSeats: trip.availableSeats.filter(s => s !== seat)
        });
      } else {
        tx.update(tripRef, {
          bookedSeats: trip.bookedSeats.filter(s => s !== seat),
          availableSeats: trip.availableSeats.includes(seat) ? trip.availableSeats : [...trip.availableSeats, seat]
        });
      }
    }

    tx.update(bookingRef, { status });
  });
}

export function cancelBookingAndFreeSeat(booking: Booking) {
  return setBookingStatus(booking, 'cancelled');
}

/** Admin only: deletes a booking and frees its seat if it was still active. */
export async function deleteBookingAndFreeSeat(booking: Booking) {
  if (!booking.id) throw new Error('Booking has no id');
  const bookingRef = doc(db, 'bookings', booking.id);
  const tripRef = doc(db, 'trips', booking.tripId);

  await runTransaction(db, async (tx) => {
    const bookingSnap = await tx.get(bookingRef);
    const tripSnap = await tx.get(tripRef);
    if (!bookingSnap.exists()) return;
    const current = bookingSnap.data() as Booking;

    if (tripSnap.exists() && current.status !== 'cancelled') {
      const trip = tripSnap.data() as Trip;
      const seat = current.seatNumber;
      tx.update(tripRef, {
        bookedSeats: trip.bookedSeats.filter(s => s !== seat),
        availableSeats: trip.availableSeats.includes(seat) ? trip.availableSeats : [...trip.availableSeats, seat]
      });
    }
    tx.delete(bookingRef);
  });
}
