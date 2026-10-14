import { demoRatedSitterBookings } from "@/features/demo/demoBookings";
import { DEMO_MODE } from "@/features/demo/demoMode";
import type { Booking } from "./BookingStore";

const demoRatings = DEMO_MODE ? demoRatedSitterBookings() : [];

export function ratingSummary(
  bookings: Booking[],
  sitterId: string,
): { average: number; count: number } | null {
  const ratings = [...bookings, ...demoRatings]
    .filter((booking) => booking.sitterId === sitterId && booking.rating)
    .map((booking) => booking.rating!.score);
  if (!ratings.length) return null;
  return {
    average: ratings.reduce((sum, score) => sum + score, 0) / ratings.length,
    count: ratings.length,
  };
}
