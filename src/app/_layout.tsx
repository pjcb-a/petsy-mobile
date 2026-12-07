import Ionicons from "@expo/vector-icons/Ionicons";
import { useFonts } from "expo-font";
import { router, Stack, type Href, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { PetsyLogo } from "@/components/branding/PetsyLogo";
import { AdminLogoutButton } from "@/components/navigation/AdminLogoutButton";
import { NotificationButton } from "@/components/navigation/NotificationButton";
import { WorkspaceNavigation } from "@/components/navigation/WorkspaceNavigation";
import { hasUtilityHeader } from "@/components/navigation/useUtilityHeader";
import { FeedbackProvider } from "@/components/ui/FeedbackProvider";
import { AvailabilityProvider } from "@/features/availability/AvailabilityStore";
import { AuthProvider, useAuth } from "@/features/auth/AuthStore";
import { BookingProvider } from "@/features/bookings/BookingStore";
import { NotificationProvider } from "@/features/notifications/NotificationStore";
import { NotificationsModal } from "@/features/notifications/NotificationsModal";
import { BusinessDirectoryProvider } from "@/features/businesses/BusinessDirectoryStore";
import { BusinessReviewsProvider } from "@/features/businesses/BusinessReviewsStore";
import { ProfileProvider } from "@/features/profiles/ProfileStore";
import { RoleProvider, useRole } from "@/features/roles/RoleStore";
import { SitterDirectoryProvider } from "@/features/sitters/SitterDirectoryStore";
import { isBackendRequested } from "@/lib/backendConfig";
import { colors } from "@/styles/global";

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
                      <WorkspaceStack />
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

function WorkspaceStack() {
  const { user } = useAuth();
  const { accountId, role } = useRole();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const workspaceKey = user && accountId && role ? `${user.id}:${accountId}:${role}` : null;
  const [openForWorkspace, setOpenForWorkspace] = useState<string | null>(null);
  const notificationsOpen = workspaceKey !== null && openForWorkspace === workspaceKey;

  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={({ route }) => {
        const showUtilityHeader = hasUtilityHeader(user?.id, accountId, role, route.name);
        const wideAdminWorkspace =
          role === "admin" &&
          pathname.startsWith("/admin") &&
          width >= 1100;
        return {
          headerShown: showUtilityHeader && !wideAdminWorkspace,
          headerTitle: () => <PetsyLogo size={25} showWordmark />,
          headerLeft: () => null,
          headerRight: showUtilityHeader ? () => (
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              {role === "admin" ? <AdminLogoutButton /> : null}
              <NotificationButton onPress={() => role === "admin" ? router.push("/admin/notifications" as Href) : setOpenForWorkspace(workspaceKey)} />
            </View>
          ) : undefined,
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.primary,
          headerShadowVisible: false,
        };
      }} />
      <WorkspaceNavigation />
      <NotificationsModal
        visible={notificationsOpen}
        onClose={() => setOpenForWorkspace(null)}
      />
    </View>
  );
}
