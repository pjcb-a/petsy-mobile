import { useLocalSearchParams } from "expo-router";

import { BookingRatingScreen } from "@/features/bookings/BookingRatingScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function BookingRatingRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <RoleGate forRole="owner" requireComplete>
      <BookingRatingScreen bookingId={id} />
    </RoleGate>
  );
}
