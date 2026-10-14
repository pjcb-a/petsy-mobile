import type { Booking } from "./BookingStore";

export function ratingSummary(
  bookings: Booking[],
  sitterId: string,
): { average: number; count: number } | null {
  const ratings = bookings
    .filter((booking) => booking.sitterId === sitterId && booking.rating)
    .map((booking) => booking.rating!.score);
  if (!ratings.length) return null;
  return {
    average: ratings.reduce((sum, score) => sum + score, 0) / ratings.length,
    count: ratings.length,
  };
}
