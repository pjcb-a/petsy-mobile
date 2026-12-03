import { datesInRange, localIsoDate, readableDate } from "@/features/availability/dates";
import { isValidTimeSlot, minuteOf } from "@/features/availability/timeSlots";
import type { Booking } from "./BookingStore";

export function isDateBooked(
  bookings: Booking[],
  sitterId: string,
  date: string,
  excludingId?: string,
): boolean {
  return bookings.some((booking) => {
    if (
      booking.id === excludingId ||
      booking.sitterId !== sitterId ||
      booking.status !== "accepted"
    )
      return false;
    if (booking.dates.includes(date)) return true;
    return booking.dates.some((night) => {
      const time = booking.timePreferences?.[night] ?? booking.timePreference;
      if (booking.serviceName !== "Overnight care" &&
        (!isValidTimeSlot(time) || minuteOf(time) + (booking.serviceDurationMinutes ?? 60) <= 1440))
        return false;
      const [year, month, day] = night.split("-").map(Number);
      return localIsoDate(new Date(year, month - 1, day + 1, 12)) === date;
    });
  });
}

export function hasBookingDateConflict(
  bookings: Booking[],
  sitterId: string,
  date: string,
  overnight: boolean,
  excludingId?: string,
): boolean {
  if (isDateBooked(bookings, sitterId, date, excludingId)) return true;
  if (!overnight) return false;
  const [year, month, day] = date.split("-").map(Number);
  const followingDay = localIsoDate(new Date(year, month - 1, day + 1, 12));
  return isDateBooked(bookings, sitterId, followingDay, excludingId);
}

export function formatBookingDates(dates: string[], overnightStay = false): string {
  if (dates.length === 0) return "No dates selected";
  const sorted = [...new Set(dates)].sort();
  if (sorted.length === 1) return readableDate(sorted[0]);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const continuous = datesInRange(first, last);
  const span = `${readableDate(first)} – ${readableDate(last)}`;
  return continuous.length === sorted.length && continuous.every((date, index) => date === sorted[index])
    ? `${span} (${sorted.length} ${overnightStay ? "nights" : "days"})`
    : `${sorted.length} dates between ${span}`;
}
