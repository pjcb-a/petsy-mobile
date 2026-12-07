import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useScreenSafeAreaEdges } from "@/components/navigation/useUtilityHeader";
import { useBookings } from "@/features/bookings/BookingStore";
import { formatBookingDates } from "@/features/bookings/bookingDates";
import { formatBookingPets } from "@/features/bookings/bookingPets";
import { BookingStatusBadge } from "@/features/bookings/BookingStatusBadge";
import { todayIso } from "@/features/availability/dates";
import { ratingSummary } from "@/features/bookings/ratings";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { capacityLabel, formatPeso, hasOrganizationProviderProfile,
  type OrganizationSitter } from "@/features/sitters/model";
import { sitterLocation, useSitters } from "@/features/sitters/useSitters";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";
import { isBackendConfigured } from "@/lib/backendConfig";
import { ProfileImage } from "@/features/profiles/ProfileImage";
import { ProviderIndicators } from "@/features/sitters/ProviderIndicators";
import { useSitterDirectory } from "@/features/sitters/SitterDirectoryStore";

export function SitterHomeScreen() {
  const safeAreaEdges = useScreenSafeAreaEdges();
  const { activeSitterId, providerClassification, providerPublicEligible } = useRole();
  const { sitter: profile } = useProfiles();
  const publicSitter = useSitters().find((item) => item.id === activeSitterId);
  const organization = providerClassification === "organization" && hasOrganizationProviderProfile(profile)
    ? profile as unknown as { name: string; address: string; description: string;
      imageUri?: string | null; coverage?: string; services?: { name: string; description: string }[];
      listing?: { services: { name: string; description: string }[] } } : null;
  const organizationServices = Array.isArray(organization?.listing?.services)
    ? organization.listing.services : Array.isArray(organization?.services)
    ? organization.services.filter((service) => typeof service?.name === "string" &&
      typeof service?.description === "string") : [];
  const privateOrganization: OrganizationSitter | null = organization ? {
    id: activeSitterId, providerClassification: "organization", name: organization.name,
    imageUri: organization.imageUri, initials: organization.name.slice(0, 2).toUpperCase(),
    area: organization.address, city: "", experience: organization.description,
    coverage: organization.coverage, services: organizationServices,
    careTypes: organizationServices.map((service) => service.name),
  } : null;
  const sitter = publicSitter ?? privateOrganization;
  const { ratings } = useSitterDirectory();
  const { bookings, isReady, error, retryLoad } = useBookings();
  if (!sitter) return <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Your Pet Sitter workspace</Text>
      <Text style={styles.subtitle}>{providerClassification === "organization"
        ? "Complete your organization profile and services to prepare your listing. Customers will request dates for your team to confirm."
        : "Complete your services and availability to prepare your listing."}</Text>
      <Action icon="calendar-outline" title={providerClassification === "organization" ? "Complete organization profile" : "Complete sitter profile"}
        detail={providerClassification === "organization" ? "Set up services and pricing" : "Set up services and available times"}
        onPress={() => router.push("/setup-profile")} />
      <Action icon="list-outline" title="Services & pricing" detail="Manage your provider catalog"
        onPress={() => router.push("/sitters/services")} />
      <Action icon="mail-outline" title="Booking requests" detail="View existing requests"
        onPress={() => router.push("/sitters/inbox")} />
    </ScrollView>
  </SafeAreaView>;
  const ownBookings = bookings.filter((booking) => booking.sitterId === sitter.id);
  const pending = ownBookings.filter((booking) => booking.status === "pending");
  const upcoming = ownBookings.filter((booking) => booking.status === "accepted" &&
    booking.dates.some((date) => date >= todayIso())).sort((a, b) => a.dates[0].localeCompare(b.dates[0]));
  const history = ownBookings.filter((booking) => ["completed", "declined", "cancelled"].includes(booking.status) ||
    booking.status === "accepted" && booking.dates.every((date) => date < todayIso()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const rating = isBackendConfigured ? ratings[sitter.id] ?? null : ratingSummary(bookings, sitter.id);
  const schedule =
    profile?.schedule?.mode === "weekly"
      ? "Repeats weekly"
      : profile?.schedule?.mode === "custom"
        ? "Selected dates"
        : "Choose dates and times";
  const editListing = () => {
    router.push("/setup-profile");
  };

  return (
    <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>{sitter.providerClassification === "organization" ? "ORGANIZATION SPACE" : "SITTER SPACE"}</Text>
        <Text style={styles.title}>Your home</Text>
        <Text style={styles.subtitle}>
          Keep your listing current so owners know the care you can offer.
        </Text>

        <View style={styles.identityCard}>
          <View style={styles.identityTop}>
            <ProfileImage uri={sitter.imageUri} name={sitter.name}
              kind={sitter.providerClassification === "organization" ? "business" : "sitter"} size={56} />
            <Text style={styles.name}>{sitter.name}</Text>
            <Pressable
              accessibilityLabel="Edit provider profile"
              accessibilityRole="button"
              onPress={editListing}
              style={styles.editIcon}
            >
              <Ionicons name="create-outline" size={21} color={colors.primary} />
            </Pressable>
          </View>
          <ProviderIndicators sitter={sitter} />
          <View style={styles.identityCopy}>
            <Text style={styles.location}>{sitterLocation(sitter)}</Text>
            <Text style={styles.rating}>
              {!providerPublicEligible && sitter.providerClassification === "organization"
                ? "Ratings become available after the public listing launches"
                : error
                ? "Ratings unavailable"
                : !isReady
                  ? "Loading ratings…"
                  : rating
                    ? `★ ${rating.average.toFixed(1)} ${sitter.providerClassification === "organization" ? "provider rating" : "reliability"} · ${rating.count} ${rating.count === 1 ? "rating" : "ratings"}`
                    : sitter.providerClassification === "organization" ? "No provider ratings yet" : "No reliability ratings yet"}
            </Text>
          </View>
        </View>

        <View style={styles.preview}>
          <Text style={styles.smallHeading}>Bookings at a glance</Text>
          <View style={styles.tags}>
            <Tag text={isReady ? `${pending.length} awaiting response` : "Loading requests"} />
            <Tag text={isReady ? `${upcoming.length} upcoming` : "Loading schedule"} />
            <Tag text={isReady ? `${history.length} past records` : "Loading history"} />
          </View>
          {isReady && pending.length ? <Text style={styles.body}>Respond to incoming requests in Booking requests.</Text> : null}
          {isReady && upcoming.length ? <>
            <Text style={styles.smallHeading}>Next confirmed care</Text>
            {upcoming.slice(0, 2).map((booking) => <View key={booking.id} style={styles.service}>
              <View style={styles.serviceCopy}>
                <Text style={styles.serviceName}>{booking.ownerName} · {booking.serviceName}</Text>
                <Text style={styles.serviceDetail}>{formatBookingDates(booking.dates, booking.overnightStay)}</Text>
                <Text style={styles.serviceDetail}>{formatBookingPets(booking.pets, booking.petDetails)}</Text>
                {booking.pricingSnapshot?.totalCentavos != null ? <Text style={styles.serviceDetail}>
                  Recorded price snapshot: {formatPeso(booking.pricingSnapshot.totalCentavos / 100)}</Text> : null}
              </View>
              <BookingStatusBadge status={booking.status} />
            </View>)}
          </> : null}
          {isReady && history.length ? <Text style={styles.approach}>
            Latest history: {history[0].ownerName} · {history[0].serviceName} · {history[0].status}
          </Text> : null}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>What owners see</Text>
          <Pressable
            accessibilityRole="button"
            onPress={editListing}
            style={styles.editLink}
          >
            <Text style={styles.editText}>Edit profile</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.primary} />
          </Pressable>
        </View>
        <View style={styles.preview}>
          <Text style={styles.body}>{sitter.experience}</Text>
          {sitter.providerClassification === "independent" && sitter.careApproach ? (
            <Text style={styles.approach}>{sitter.careApproach}</Text>
          ) : null}
          {sitter.providerClassification === "independent" ? <View style={styles.tags}>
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
          </View> : sitter.coverage ? <Text style={styles.approach}>Service coverage: {sitter.coverage}</Text> : null}
          <Text style={styles.smallHeading}>Profile service summaries</Text>
          <Text style={styles.approach}>Current provider-managed prices and add-ons are in Services & pricing.</Text>
          {sitter.services.map((service) => (
            <View key={service.name} style={styles.service}>
              <View style={styles.serviceCopy}>
                <Text style={styles.serviceName}>{service.name}</Text>
                <Text style={styles.serviceDetail}>{service.description}</Text>
              </View>
              {!isBackendConfigured && "price" in service ? <Text style={styles.price}>
                {formatPeso(service.price)}
                <Text style={styles.unit}>/{service.unit}</Text>
              </Text> : null}
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Manage care</Text>
        <Action icon="list-outline" title="Services & pricing"
          detail="Manage your provider catalog and service-specific fees"
          onPress={() => router.push("/sitters/services")} />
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
              ? `${pending.length} ${pending.length === 1 ? "request" : "requests"} waiting for a response`
              : "Review requests from pet owners"
          }
          onPress={() => router.push("/sitters/inbox")}
        />
        <Action
          icon="calendar-outline"
          title={sitter.providerClassification === "organization" ? "Booking calendar" : "Availability"}
          detail={sitter.providerClassification === "organization" ? "Requests, reservations, and history" : schedule}
          onPress={() => router.push("/sitters/calendar")}
        />
        <Text style={styles.localNote}>
          {isBackendConfigured
            ? sitter.providerClassification === "organization"
              ? "Your organization profile and provider-level requests sync with this account. Individual sitter assignment stays with your organization."
              : "Your listing, calendar, and requests sync with your account. Petsy checks for new requests while the app is open."
            : "Listing changes and requests are currently stored on this device."}
        </Text>
      </ScrollView>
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
  icon: "mail-outline" | "calendar-outline" | "list-outline";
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
