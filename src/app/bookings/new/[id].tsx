import { useLocalSearchParams } from "expo-router";

import { RoleGate } from "@/features/roles/RoleGate";
import { BookingFormScreen } from "@/features/bookings/BookingFormScreen";

export default function BookingFormRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RoleGate forRole="owner"><BookingFormScreen sitterId={id} /></RoleGate>;
}
