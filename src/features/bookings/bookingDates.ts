import { localIsoDate, readableDate } from "@/features/availability/dates";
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
    if (
      booking.serviceName !== "Overnight care" &&
      (!isValidTimeSlot(booking.timePreference) ||
        minuteOf(booking.timePreference) + 60 <= 1440)
    )
      return false;
    return booking.dates.some((night) => {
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

export function formatBookingDates(dates: string[]): string {
  return dates.map(readableDate).join(" · ");
}
