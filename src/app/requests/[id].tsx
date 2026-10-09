import { Redirect, useLocalSearchParams } from "expo-router";

export default function RequestRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <Redirect href={{ pathname: "/bookings/new/[id]", params: { id } }} />;
}
