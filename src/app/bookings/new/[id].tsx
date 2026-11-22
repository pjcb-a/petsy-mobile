import { useLocalSearchParams } from "expo-router";

import { BookingFormScreen } from "@/features/bookings/BookingFormScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function BookingFormRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <RoleGate forRole="owner" intent={{ bookingSitterId: id }}>
      <BookingFormScreen sitterId={id} />
    </RoleGate>
  );
}
