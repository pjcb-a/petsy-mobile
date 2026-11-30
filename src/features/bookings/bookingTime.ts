import {
  formatTimeRange,
  formatTimeSlot,
} from "@/features/availability/timeSlots";

import type { Booking } from "./BookingStore";

export function formatBookingTime(
  booking: Pick<Booking, "timePreference" | "timeEnd" | "timeOvernight" | "serviceDurationMinutes">,
): string {
  if (booking.timeEnd && booking.timeOvernight)
    return formatTimeRange({
      start: booking.timePreference,
      end: booking.timeEnd,
      overnight: true,
    });
  return formatTimeSlot(booking.timePreference, booking.serviceDurationMinutes ?? 60);
}
