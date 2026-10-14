import { useLocalSearchParams } from "expo-router";

import { BookingReceiptScreen } from "@/features/bookings/BookingReceiptScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function BookingReceiptRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <RoleGate forRole="owner">
      <BookingReceiptScreen bookingId={id} />
    </RoleGate>
  );
}
