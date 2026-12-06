import { useLocalSearchParams } from "expo-router";

import { BookingFormScreen } from "@/features/bookings/BookingFormScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function BookingFormRoute() {
  const { id, serviceId } = useLocalSearchParams<{ id: string; serviceId?: string }>();
  return (
    <RoleGate forRole="owner" intent={{ bookingSitterId: id, bookingServiceId: serviceId }} requireComplete>
      <BookingFormScreen sitterId={id} catalogServiceId={serviceId} />
    </RoleGate>
  );
}
