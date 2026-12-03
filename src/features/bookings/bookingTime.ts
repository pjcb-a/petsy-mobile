import {
  formatTimeRange,
  formatTimeSlot,
  formatClock,
  minuteOf,
} from "@/features/availability/timeSlots";
import { localIsoDate, readableDate } from "@/features/availability/dates";

import type { Booking } from "./BookingStore";

const manilaClock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Manila",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function clockAt(iso: string) {
  const parts = manilaClock.formatToParts(new Date(iso));
  const value = (part: string) => parts.find((item) => item.type === part)?.value ?? "00";
  return `${value("hour")}:${value("minute")}`;
}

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

export function bookingScheduleLines(booking: Pick<Booking,
  "dates" | "timePreference" | "timePreferences" | "timeEnd" | "timeEnds" | "timeOvernight" |
  "overnightStay" | "checkOutTime" |
  "serviceDurationMinutes" | "scheduleEntries">): string[] {
  if (booking.overnightStay && booking.dates.length) {
    const nights = [...booking.dates].sort();
    const [year, month, day] = nights[nights.length - 1].split("-").map(Number);
    const checkoutDate = localIsoDate(new Date(year, month - 1, day + 1, 12));
    return [`Check-in · ${readableDate(nights[0])} · ${formatClock(booking.timePreference)}`,
      `Check-out · ${readableDate(checkoutDate)} · ${formatClock(booking.checkOutTime ?? "")}`];
  }
  const stored = new Map(booking.scheduleEntries?.map((entry) => [entry.date, entry]));
  return booking.dates.map((date) => {
    const entry = stored.size === booking.dates.length ? stored.get(date) : undefined;
    if (entry) {
      const start = clockAt(entry.startsAt);
      return `${readableDate(date)} · ${formatTimeRange({ start, end: clockAt(entry.endsAt),
        overnight: minuteOf(start) + entry.durationMinutes >= 1440 })}`;
    }
    const start = booking.timePreferences?.[date] ?? booking.timePreference;
    const end = booking.timeEnds?.[date] ?? booking.timeEnd;
    const time = booking.timeOvernight && end
      ? formatTimeRange({ start, end, overnight: true })
      : formatTimeSlot(start, booking.serviceDurationMinutes ?? 60);
    return `${readableDate(date)} · ${time}`;
  });
}
