import Ionicons from "@expo/vector-icons/Ionicons";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AvailabilityProvider } from "@/features/availability/AvailabilityStore";
import { BusinessReviewsProvider } from "@/features/businesses/BusinessReviewsStore";
import { BookingProvider } from "@/features/bookings/BookingStore";
import { ProfileProvider } from "@/features/profiles/ProfileStore";
import { RoleProvider } from "@/features/roles/RoleStore";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    NunitoSans_400Regular: require("@expo-google-fonts/nunito-sans/400Regular/NunitoSans_400Regular.ttf"),
    NunitoSans_500Medium: require("@expo-google-fonts/nunito-sans/500Medium/NunitoSans_500Medium.ttf"),
    NunitoSans_600SemiBold: require("@expo-google-fonts/nunito-sans/600SemiBold/NunitoSans_600SemiBold.ttf"),
    NunitoSans_700Bold: require("@expo-google-fonts/nunito-sans/700Bold/NunitoSans_700Bold.ttf"),
    NunitoSans_800ExtraBold: require("@expo-google-fonts/nunito-sans/800ExtraBold/NunitoSans_800ExtraBold.ttf"),
    ...Ionicons.font,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <RoleProvider>
        <ProfileProvider>
          <AvailabilityProvider>
            <BookingProvider>
              <BusinessReviewsProvider>
                <Stack screenOptions={{ headerShown: false }} />
                <StatusBar style="dark" />
              </BusinessReviewsProvider>
            </BookingProvider>
          </AvailabilityProvider>
        </ProfileProvider>
      </RoleProvider>
    </SafeAreaProvider>
  );
}
