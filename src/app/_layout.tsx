import Ionicons from "@expo/vector-icons/Ionicons";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { FeedbackProvider } from "@/components/ui/FeedbackProvider";
import { AvailabilityProvider } from "@/features/availability/AvailabilityStore";
import { AuthProvider, useAuth } from "@/features/auth/AuthStore";
import { BookingProvider } from "@/features/bookings/BookingStore";
import { NotificationProvider } from "@/features/notifications/NotificationStore";
import { BusinessDirectoryProvider } from "@/features/businesses/BusinessDirectoryStore";
import { BusinessReviewsProvider } from "@/features/businesses/BusinessReviewsStore";
import { ProfileProvider } from "@/features/profiles/ProfileStore";
import { RoleProvider } from "@/features/roles/RoleStore";
import { SitterDirectoryProvider } from "@/features/sitters/SitterDirectoryStore";
import { isBackendRequested } from "@/lib/backendConfig";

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
      <GestureHandlerRootView style={{ flex: 1 }}>
        <FeedbackProvider>
          <AuthProvider>
            <AccountWorkspace />
          </AuthProvider>
        </FeedbackProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

function AccountWorkspace() {
  const { user } = useAuth();
  const workspaceKey = isBackendRequested ? user?.id ?? "signed-out" : "local";
  return (
    <RoleProvider key={workspaceKey}>
      <ProfileProvider>
            <SitterDirectoryProvider>
              <AvailabilityProvider>
                <BookingProvider>
                  <NotificationProvider>
                  <BusinessDirectoryProvider>
                    <BusinessReviewsProvider>
                      <StatusBar style="dark" />
                      <Stack screenOptions={{ headerShown: false }} />
                    </BusinessReviewsProvider>
                  </BusinessDirectoryProvider>
                  </NotificationProvider>
                </BookingProvider>
              </AvailabilityProvider>
            </SitterDirectoryProvider>
      </ProfileProvider>
    </RoleProvider>
  );
}
