import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppTabBar } from "@/components/navigation/AppTabBar";
import { useBookings } from "@/features/bookings/BookingStore";
import { ratingSummary } from "@/features/bookings/ratings";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { capacityLabel, formatPeso } from "@/features/sitters/model";
import { sitterLocation, useSitters } from "@/features/sitters/useSitters";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";
import { isBackendConfigured } from "@/lib/backendConfig";

export function SitterHomeScreen() {
  const { activeSitterId } = useRole();
  const { sitter: profile } = useProfiles();
  const sitter = useSitters().find((item) => item.id === activeSitterId);
  const { bookings, isReady, error, retryLoad } = useBookings();
  if (!sitter) return null;
  const pending = bookings.filter(
    (booking) => booking.sitterId === sitter.id && booking.status === "pending",
  ).length;
  const rating = ratingSummary(bookings, sitter.id);
  const schedule =
    profile?.schedule.mode === "weekly"
      ? "Repeats weekly"
      : profile?.schedule.mode === "custom"
        ? "Selected dates"
        : "Choose dates and times";

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>SITTER SPACE</Text>
        <Text style={styles.title}>Your home</Text>
        <Text style={styles.subtitle}>
          Keep your listing current so owners know the care you can offer.
        </Text>

        <View style={styles.identityCard}>
          <View style={styles.identityTop}>
            <View style={styles.avatar}>
              <Text style={styles.initials}>{sitter.initials}</Text>
              <Ionicons
                name="paw"
                color={colors.text}
                size={14}
                style={styles.paw}
              />
            </View>
            <Text style={styles.name}>{sitter.name}</Text>
            <Pressable
              accessibilityLabel="Edit public listing"
              accessibilityRole="button"
              onPress={() => router.push("/setup-profile")}
              style={styles.editIcon}
            >
              <Ionicons name="create-outline" size={21} color={colors.primary} />
            </Pressable>
          </View>
          <View style={styles.identityCopy}>
            <Text style={styles.location}>{sitterLocation(sitter)}</Text>
            <Text style={styles.rating}>
              {error
                ? "Ratings unavailable"
                : !isReady
                  ? "Loading ratings…"
                  : rating
                    ? `★ ${rating.average.toFixed(1)} reliability · ${rating.count} ${rating.count === 1 ? "rating" : "ratings"}`
                    : "No reliability ratings yet"}
            </Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>What owners see</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/setup-profile")}
            style={styles.editLink}
          >
            <Text style={styles.editText}>Edit listing</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.primary} />
          </Pressable>
        </View>
        <View style={styles.preview}>
          <Text style={styles.body}>{sitter.experience}</Text>
          {sitter.careApproach ? (
            <Text style={styles.approach}>{sitter.careApproach}</Text>
          ) : null}
          <View style={styles.tags}>
            <Tag
              text={`${sitter.maxPetsPlus ? "" : "Up to "}${capacityLabel(sitter)}`}
            />
            {sitter.longStayNights > 0 && (
              <Tag text={`Up to ${sitter.longStayNights} nights`} />
            )}
            <Tag
              text={
                sitter.introAvailable
                  ? "Meet first available"
                  : "No meet-and-greet"
              }
            />
          </View>
          <Text style={styles.smallHeading}>Services & rates</Text>
          {sitter.services.map((service) => (
            <View key={service.name} style={styles.service}>
              <View style={styles.serviceCopy}>
                <Text style={styles.serviceName}>{service.name}</Text>
                <Text style={styles.serviceDetail}>{service.description}</Text>
              </View>
              <Text style={styles.price}>
                {formatPeso(service.price)}
                <Text style={styles.unit}>/{service.unit}</Text>
              </Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Manage care</Text>
        {error && (
          <View style={styles.errorBox}>
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void retryLoad();
              }}
            >
              <Text style={styles.editText}>Try again</Text>
            </Pressable>
          </View>
        )}
        <Action
          icon="mail-outline"
          title="Booking requests"
          detail={
            isReady
              ? `${pending} ${pending === 1 ? "request" : "requests"} waiting for a response`
              : "Review requests from pet owners"
          }
          onPress={() => router.push("/sitters/inbox")}
        />
        <Action
          icon="calendar-outline"
          title="Availability"
          detail={schedule}
          onPress={() => router.push("/sitters/calendar")}
        />
        <Text style={styles.localNote}>
          {isBackendConfigured
            ? "Your listing, calendar, and requests sync with your account. Petsy checks for new requests while the app is open."
            : "Listing changes and requests are currently stored on this device."}
        </Text>
      </ScrollView>
      <AppTabBar active="dashboard" mode="sitter" />
    </SafeAreaView>
  );
}

function Tag({ text }: { text: string }) {
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText}>{text}</Text>
    </View>
  );
}

function Action({
  icon,
  title,
  detail,
  onPress,
}: {
  icon: "mail-outline" | "calendar-outline";
  title: string;
  detail: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      <View style={styles.actionIcon}>
        <Ionicons name={icon} size={23} color={colors.primary} />
      </View>
      <View style={styles.actionCopy}>
        <Text style={styles.actionTitle}>{title}</Text>
        <Text style={styles.actionDetail}>{detail}</Text>
      </View>
      <Ionicons name="chevron-forward" size={19} color={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: {
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: layout.floatingNavClearance,
    gap: spacing.md,
  },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1,
  },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 29 },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: spacing.md,
  },
  identityCard: {
    gap: spacing.sm,
    backgroundColor: colors.secondary,
    borderWidth: 1,
    borderColor: colors.text,
    borderRadius: radius.card,
    padding: spacing.lg,
  },
  identityTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 17,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  initials: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 17,
  },
  paw: { position: "absolute", right: 3, bottom: 2 },
  identityCopy: { gap: 3 },
  name: { flex: 1, minWidth: 0, color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 18 },
  location: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  rating: {
    color: colors.textMuted,
    fontFamily: fontFamily.bold,
    fontSize: 12,
  },
  editIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 19,
    marginTop: spacing.xl,
  },
  editLink: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  editText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  preview: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.md,
  },
  body: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  approach: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 20,
  },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tag: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  tagText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 11 },
  smallHeading: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 15,
    marginTop: spacing.sm,
  },
  service: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  serviceCopy: { flex: 1, gap: 3 },
  serviceName: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  serviceDetail: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
  },
  price: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 14,
  },
  unit: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 11,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 76,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.md,
  },
  pressed: { opacity: 0.75 },
  actionIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: radius.input,
  },
  actionCopy: { flex: 1, gap: 3 },
  actionTitle: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  actionDetail: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  errorBox: {
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.errorSoft,
    borderRadius: radius.input,
  },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 12 },
  localNote: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
});
