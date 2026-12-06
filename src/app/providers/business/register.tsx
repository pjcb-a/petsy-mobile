import { SignInScreen } from "@/features/auth/SignInScreen";

export default function BusinessRegistrationRoute() {
  return <SignInScreen initialMode="signup" registrationKind="pet_business_owner" />;
}
