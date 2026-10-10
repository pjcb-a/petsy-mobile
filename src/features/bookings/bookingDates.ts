import { readableDate } from "@/features/availability/dates";
import type { Booking } from "./BookingStore";

export function isDateBooked(bookings: Booking[], sitterId: string, date: string, excludingId?: string): boolean {
  return bookings.some((booking) => booking.id !== excludingId && booking.sitterId === sitterId && booking.status === "accepted" && booking.dates.includes(date));
}

export function formatBookingDates(dates: string[]): string {
  return dates.map(readableDate).join(" · ");
}
