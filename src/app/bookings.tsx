import { BookingsScreen } from "@/features/bookings/BookingsScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function BookingsRoute() {
  return (
    <RoleGate forRole="owner">
      <BookingsScreen />
    </RoleGate>
  );
}
