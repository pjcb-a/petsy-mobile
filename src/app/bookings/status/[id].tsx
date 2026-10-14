import { useLocalSearchParams } from "expo-router";

import { BookingStatusScreen } from "@/features/bookings/BookingStatusScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function BookingStatusRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <RoleGate forRole="owner">
      <BookingStatusScreen bookingId={id} />
    </RoleGate>
  );
}
