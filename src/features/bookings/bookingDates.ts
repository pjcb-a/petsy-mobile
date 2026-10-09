import type { Booking } from "./BookingStore";

export function isDateBooked(bookings: Booking[], sitterId: string, date: string, excludingId?: string): boolean {
  return bookings.some((booking) => booking.id !== excludingId && booking.sitterId === sitterId && booking.status === "accepted" && booking.startDate <= date && date <= booking.endDate);
}
