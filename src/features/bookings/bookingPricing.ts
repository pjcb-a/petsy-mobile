import type { Booking } from "./BookingStore";

export function bookingPriceSummary(booking: Pick<Booking,
  "dates" | "servicePrice" | "serviceUnit" | "scheduleEntries" | "pricingSnapshot">): { appointments: number; total: number } | null {
  if (booking.pricingSnapshot?.totalCentavos !== null &&
      booking.pricingSnapshot?.totalCentavos !== undefined)
    return { appointments: booking.dates.length,
      total: booking.pricingSnapshot.totalCentavos / 100 };
  const entries = booking.scheduleEntries ?? [];
  if (entries.length) {
    if (entries.length !== booking.dates.length ||
      new Set(entries.map((entry) => entry.date)).size !== booking.dates.length ||
      booking.dates.some((date) => !entries.some((entry) => entry.date === date)))
      return null;
    return { appointments: entries.length,
      total: entries.reduce((sum, entry) => sum + entry.rateAmount, 0) };
  }
  if (booking.serviceUnit === "pet") return null;
  return booking.servicePrice === undefined || !booking.dates.length ? null
    : { appointments: booking.dates.length, total: booking.servicePrice * booking.dates.length };
}
