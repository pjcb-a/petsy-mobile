import { StoresScreen } from "@/features/businesses/StoresScreen";
import { BrowseGate } from "@/features/roles/BrowseGate";

export default function StoresRoute() {
  return (
    <BrowseGate>
      <StoresScreen />
    </BrowseGate>
  );
}
