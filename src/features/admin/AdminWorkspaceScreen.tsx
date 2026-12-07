import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PetsyLogo } from "@/components/branding/PetsyLogo";
import { navigationConfig } from "@/components/navigation/navigationConfig";
import {
  advertisedPriceText,
  pesosText,
  type ProviderCatalog,
} from "@/features/sitterWorkspace/catalogTypes";
import { BusinessProfileForm } from "@/features/businesses/BusinessProfileForm";
import { apiRequest } from "@/lib/api";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { useAdmin, type AdminBusiness, type Application, type Provider } from "./AdminStore";

type Section =
  | "overview"
  | "applications"
  | "sitters"
  | "businesses"
  | "accounts"
  | "activity"
  | "notifications";
const sectionTitles: Record<Section, string> = {
  overview: "Overview",
  applications: "Provider applications",
  sitters: "Pet Sitters",
  businesses: "Pet Businesses",
  accounts: "Accounts",
  activity: "Activity",
  notifications: "Review queue",
};
const auxiliaryLinks = [
  {
    label: "Activity",
    href: "/admin/activity" as const,
    icon: "time-outline" as const,
  },
  {
    label: "Review queue",
    href: "/admin/notifications" as const,
    icon: "notifications-outline" as const,
  },
  {
    label: "Settings",
    href: "/settings" as const,
    icon: "settings-outline" as const,
  },
];
function label(value: string | null | undefined) {
  return (value ?? "Not set").replaceAll("_", " ");
}
function date(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString() : "Not recorded";
}

export function AdminWorkspaceScreen({ section }: { section: Section }) {
  return <AdminWorkspaceContent key={section} section={section} />;
}

function AdminWorkspaceContent({ section }: { section: Section }) {
  const {
    dashboard,
    businesses,
    reviewQueue,
    loading,
    error,
    refresh,
    createBusiness,
  } = useAdmin();
  const { width } = useWindowDimensions();
  const desktop = width >= 900;
  const applications = dashboard?.applications ?? [];
  const providers = dashboard?.providers ?? [];
  const [query, setQuery] = useState("");
  const [creatingBusiness, setCreatingBusiness] = useState(false);
  const [filter, setFilter] = useState<
    "all" | "pending" | "approved" | "listed" | "suspended"
  >("all");
  const search = query.trim().toLowerCase();
  const matchingApplications = applications.filter(
    (item) =>
      (filter !== "pending" ||
        ["submitted", "under_review"].includes(item.application_status)) &&
      (filter !== "approved" || item.application_status === "approved") &&
      (!search ||
        [
          item.email,
          item.sitter_profile?.name,
          item.business_name,
          item.provider_classification,
          item.application_status,
        ].some((value) => value?.toLowerCase().includes(search))),
  );
  const matchingProviders = providers.filter(
    (item) =>
      (filter !== "listed" || item.publicly_eligible) &&
      (filter !== "suspended" || item.operational_status === "suspended") &&
      (!search ||
        [
          item.email,
          item.sitter_name,
          item.business_name,
          item.provider_classification,
          item.verification_status,
          item.operational_status,
        ].some((value) => value?.toLowerCase().includes(search))),
  );
  const sitterBookings = providers.filter(
    (item) => item.active_role === "pet_sitter",
  );
  const bookingCount = sitterBookings.reduce(
    (total, item) => total + item.booking_count,
    0,
  );
  const openBookingCount = sitterBookings.reduce(
    (total, item) => total + item.open_booking_count,
    0,
  );
  if (section === "businesses" && creatingBusiness) {
    return (
      <BusinessProfileForm
        initial={null}
        save={createBusiness}
        afterSave="/admin/businesses"
        adminManaged
      />
    );
  }
  return (
    <SafeAreaView edges={["bottom"]} style={styles.safe}>
      <View style={styles.shell}>
        {desktop ? (
          <View style={styles.sidebar}>
            <PetsyLogo size={28} showWordmark />
            <Text style={styles.sidebarTitle}>ADMIN WORKSPACE</Text>
            {navigationConfig.admin.items.map((item) => (
              <NavLink
                key={item.id}
                label={item.label}
                icon={item.icon}
                href={item.href}
                active={
                  item.href ===
                  `/admin${section === "overview" ? "" : `/${section}`}`
                }
              />
            ))}
            {auxiliaryLinks.map((item) => (
              <NavLink
                key={item.href}
                {...item}
                active={item.href === `/admin/${section}`}
              />
            ))}
          </View>
        ) : null}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            desktop && styles.desktopContent,
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.heading}>
            <View style={styles.headingText}>
              <Text style={styles.eyebrow}>P E T S Y / A D M I N</Text>
              <Text style={styles.title}>{sectionTitles[section]}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Refresh Admin data"
              onPress={() => {
                void refresh();
              }}
              style={styles.iconButton}
            >
              <Ionicons name="refresh" size={22} color={colors.primary} />
            </Pressable>
          </View>
          {!desktop ? (
            <View style={styles.quickLinks}>
              {auxiliaryLinks.slice(0, 2).map((item) => (
                <NavLink
                  key={item.href}
                  {...item}
                  active={item.href === `/admin/${section}`}
                />
              ))}
            </View>
          ) : null}
          {loading && !dashboard ? (
            <ActivityIndicator color={colors.primary} style={styles.loader} />
          ) : null}
          {error ? (
            <Card>
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
              <Action
                label="Try again"
                onPress={() => {
                  void refresh();
                }}
              />
            </Card>
          ) : null}
          {dashboard && section === "overview" ? (
            <>
              <View style={[styles.metrics, desktop && styles.metricsDesktop]}>
                <Metric
                  label="Awaiting review"
                  value={dashboard.summary.pending_applications}
                />
                <Metric
                  label="Approved providers"
                  value={dashboard.summary.approved_providers}
                />
                <Metric
                  label="Active sitters"
                  value={dashboard.summary.active_sitters}
                />
                <Metric
                  label="Active businesses"
                  value={dashboard.summary.active_businesses}
                />
                <Metric
                  label="Restricted accounts"
                  value={dashboard.summary.restricted_accounts}
                />
                <Metric
                  label="Suspended providers"
                  value={dashboard.summary.suspended_providers}
                />
                <Metric label="Sitter bookings" value={bookingCount} />
                <Metric label="Open sitter bookings" value={openBookingCount} />
              </View>
              <SectionHeading
                title="Applications to review"
                onPress={() => router.push("/admin/applications" as Href)}
              />
              {applications
                .filter((item) =>
                  ["submitted", "under_review"].includes(
                    item.application_status,
                  ),
                )
                .slice(0, 3)
                .map((item) => (
                  <ApplicationCard key={item.id} item={item} />
                ))}
              {!applications.some((item) =>
                ["submitted", "under_review"].includes(item.application_status),
              ) ? (
                <Text style={styles.note}>
                  No applications need review right now.
                </Text>
              ) : null}
              <SectionHeading
                title="Recent administrative activity"
                onPress={() => router.push("/admin/activity" as Href)}
              />
              {dashboard.activity.slice(0, 4).map((item, index) => (
                <Card key={`${item.target_id}-${index}`}>
                  <Text style={styles.cardTitle}>{label(item.action)}</Text>
                  <Text style={styles.meta}>
                    {label(item.category)} · {date(item.occurred_at)}
                  </Text>
                  <Text style={styles.meta}>Target {item.target_id}</Text>
                </Card>
              ))}
              {!dashboard.activity.length ? (
                <Text style={styles.note}>
                  No administrative actions recorded.
                </Text>
              ) : null}
            </>
          ) : null}
          {dashboard && section === "applications" ? (
            <>
              <TextInput
                accessibilityLabel="Search applications"
                placeholder="Search applicant, role, or status"
                value={query}
                onChangeText={setQuery}
                style={styles.input}
              />
              <View style={styles.filterRow}>
                {(["all", "pending", "approved"] as const).map((option) => (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    accessibilityState={{ selected: filter === option }}
                    onPress={() => setFilter(option)}
                    style={[
                      styles.filterChip,
                      filter === option && styles.filterChipSelected,
                    ]}
                  >
                    <Text
                      style={
                        filter === option
                          ? styles.filterTextSelected
                          : styles.filterText
                      }
                    >
                      {label(option)}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <List
                items={matchingApplications}
                empty="No provider applications recorded."
                render={(item) => <ApplicationCard key={item.id} item={item} />}
              />
            </>
          ) : null}
          {dashboard && section === "sitters" ? (
            <>
              <Text style={styles.note}>
                Independent sitters and pet sitting organizations register
                through the same Pet Sitter path. Review each application,
                verification, partnership, and activation separately.
              </Text>
              <TextInput
                accessibilityLabel="Search providers"
                placeholder="Search provider, classification, or status"
                value={query}
                onChangeText={setQuery}
                style={styles.input}
              />
              <View style={styles.filterRow}>
                {(["all", "listed", "suspended"] as const).map((option) => (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    accessibilityState={{ selected: filter === option }}
                    onPress={() => setFilter(option)}
                    style={[
                      styles.filterChip,
                      filter === option && styles.filterChipSelected,
                    ]}
                  >
                    <Text
                      style={
                        filter === option
                          ? styles.filterTextSelected
                          : styles.filterText
                      }
                    >
                      {label(option)}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <List
                items={matchingProviders.filter(
                  (item) => item.active_role === "pet_sitter",
                )}
                empty="No providers recorded."
                render={(item) => <ProviderCard key={item.id} item={item}
                  application={dashboard.applications.find((application) => application.applicant_id === item.id)} />}
              />
            </>
          ) : null}
          {dashboard && section === "businesses" ? (
            <AdminBusinesses
              businesses={businesses}
              query={query}
              onQueryChange={setQuery}
              onCreate={() => setCreatingBusiness(true)}
            />
          ) : null}
          {dashboard && section === "accounts" ? (
            <>
              <Text style={styles.note}>
                Account oversight is read only. Restricted legacy accounts
                require an authorized resolution process.
              </Text>
              <List
                items={dashboard.accounts}
                empty="No accounts recorded."
                render={(item) => (
                  <Card key={item.id}>
                    <Text style={styles.cardTitle}>
                      {item.email ?? item.id}
                    </Text>
                    <Text style={styles.meta}>
                      Role: {label(item.active_role)}
                    </Text>
                    <Text style={styles.meta}>
                      Migration:{" "}
                      {item.migration_resolution_required
                        ? "Resolution required"
                        : "Resolved"}
                    </Text>
                    {item.operational_status ? (
                      <Text style={styles.meta}>
                        Provider: {label(item.operational_status)}
                      </Text>
                    ) : null}
                  </Card>
                )}
              />
            </>
          ) : null}
          {dashboard && section === "activity" ? (
            <List
              items={dashboard.activity}
              empty="No administrative actions recorded."
              render={(item, index) => (
                <Card key={`${item.target_id}-${index}`}>
                  <Text style={styles.cardTitle}>{label(item.action)}</Text>
                  <Text style={styles.meta}>
                    {label(item.category)} · {date(item.occurred_at)}
                  </Text>
                  <Text style={styles.meta}>Admin {item.admin_id}</Text>
                  <Text style={styles.meta}>Target {item.target_id}</Text>
                  {item.reason ? (
                    <Text style={styles.body}>{item.reason}</Text>
                  ) : null}
                </Card>
              )}
            />
          ) : null}
          {dashboard && section === "notifications" ? (
            <>
              <Text style={styles.note}>
                Submitted and under-review applications are your current review
                queue.
              </Text>
              <List
                items={applications.filter((item) =>
                  reviewQueue.includes(item.id),
                )}
                empty="No applications awaiting review."
                render={(item) => <ApplicationCard key={item.id} item={item} />}
              />
            </>
          ) : null}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function List<T>({
  items,
  empty,
  render,
}: {
  items: T[];
  empty: string;
  render: (item: T, index: number) => React.ReactNode;
}) {
  if (!items.length) return <Text style={styles.note}>{empty}</Text>;
  return <View style={styles.list}>{items.map(render)}</View>;
}
function Card({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}
function Action({
  label: text,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.action, disabled && styles.disabled]}
    >
      <Text style={styles.actionText}>{text}</Text>
    </Pressable>
  );
}
function NavLink({
  label: text,
  icon,
  href,
  active,
}: {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  href: string | Href;
  active: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push(href as Href)}
      style={[styles.navLink, active && styles.navActive]}
    >
      <Ionicons
        name={icon}
        size={18}
        color={active ? colors.primary : colors.textMuted}
      />
      <Text style={[styles.navText, active && styles.navTextActive]}>
        {text}
      </Text>
    </Pressable>
  );
}
function Metric({ label: text, value }: { label: string; value: number }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.meta}>{text}</Text>
    </View>
  );
}
function SectionHeading({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={styles.sectionHeading}
    >
      <Text style={styles.sectionTitle}>{title}</Text>
      <Ionicons name="arrow-forward" size={18} color={colors.primary} />
    </Pressable>
  );
}

function ApplicationCard({ item }: { item: Application }) {
  const { review } = useAdmin();
  const [reason, setReason] = useState("");
  const [pendingDecision, setPendingDecision] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name =
    item.sitter_profile?.name ??
    item.business_name ??
    item.email ??
    item.applicant_id;
  const actions =
    item.application_status === "submitted"
      ? item.intended_role === "pet_sitter"
        ? [{ value: "approved", title: "Approve Account" }, { value: "rejected", title: "Reject" }]
        : [{ value: "under_review", title: "Begin review" }]
      : item.application_status === "under_review"
        ? [
            { value: "approved", title: item.intended_role === "pet_sitter" ? "Approve Account" : "Approve" },
            { value: "changes_requested", title: "Request changes" },
            { value: "rejected", title: "Reject" },
          ]
        : [];
  async function decide(status: string) {
    setBusy(true);
    setError(null);
    try {
      await review(item.id, status, reason);
      setReason("");
      setPendingDecision(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Decision failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <Text style={styles.cardTitle}>{name}</Text>
      <Text style={styles.meta}>
        {label(item.intended_role)} · {label(item.application_status)} ·{" "}
        {date(item.submitted_at)}
      </Text>
      <Text style={styles.meta}>
        Applicant: {item.email ?? item.applicant_id}
      </Text>
      {item.intended_role === "pet_sitter" ? (
        <>
          <Text style={styles.meta}>
            Classification: {label(item.provider_classification)}
          </Text>
          <Text style={styles.body}>
            {item.sitter_profile?.description ?? "No sitter profile submitted."}
          </Text>
          <Text style={styles.meta}>
            Address: {item.sitter_profile?.address ?? "Not recorded"}
          </Text>
          {typeof item.submitted_information?.representativeName ===
          "string" ? (
            <Text style={styles.meta}>
              Representative: {item.submitted_information.representativeName}
            </Text>
          ) : null}
          {typeof item.submitted_information?.coverage === "string" ? (
            <Text style={styles.meta}>
              Coverage: {item.submitted_information.coverage}
            </Text>
          ) : null}
          {typeof item.submitted_information?.contactEmail === "string" ? (
            <Text style={styles.meta}>
              Contact email: {item.submitted_information.contactEmail}
            </Text>
          ) : null}
          {typeof item.submitted_information?.contactPhone === "string" ? (
            <Text style={styles.meta}>
              Contact phone: {item.submitted_information.contactPhone}
            </Text>
          ) : null}
          {Array.isArray(item.submitted_information?.petTypes) ? (
            <Text style={styles.meta}>
              Pet types:{" "}
              {item.submitted_information.petTypes
                .filter((type): type is string => typeof type === "string")
                .join(", ") || "Not selected"}
            </Text>
          ) : null}
          <Text style={styles.meta}>
            Services:{" "}
            {item.sitter_profile?.listing?.services
              ?.map((service) => service.name)
              .join(", ") ||
              (Array.isArray(item.submitted_information?.services)
                ? item.submitted_information.services
                    .filter((service): service is { name: string } =>
                      Boolean(
                        service &&
                        typeof service === "object" &&
                        "name" in service &&
                        typeof service.name === "string",
                      ),
                    )
                    .map((service) => service.name)
                    .join(", ")
                : "") ||
              "Not recorded"}
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.body}>
            {item.business_description ?? "No business description submitted."}
          </Text>
          <Text style={styles.meta}>
            Address: {item.business_address ?? "Not recorded"}
          </Text>
          <Text style={styles.meta}>
            Services:{" "}
            {item.business_services
              ?.map((service) => service.name)
              .join(", ") || "Not recorded"}
          </Text>
        </>
      )}
      {Object.keys(item.submitted_information ?? {}).length ? (
        <>
          <Action
            label={
              detailsOpen ? "Hide submitted details" : "View submitted details"
            }
            onPress={() => setDetailsOpen((open) => !open)}
          />
          {detailsOpen ? (
            <Text style={styles.meta}>
              {JSON.stringify(item.submitted_information, null, 2)}
            </Text>
          ) : null}
        </>
      ) : null}
      {actions.some((action) => action.value !== "under_review") ? (
        <TextInput
          accessibilityLabel="Decision reason"
          placeholder="Reason for correction or rejection"
          multiline
          value={reason}
          onChangeText={setReason}
          style={styles.input}
        />
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {pendingDecision ? (
        <View style={styles.confirmBox}>
          <Text style={styles.body}>
            Confirm {label(pendingDecision)} for {name}?
            {reason.trim() ? ` Reason: ${reason.trim()}` : ""}
          </Text>
          <View style={styles.actions}>
            <Action
              label="Keep reviewing"
              disabled={busy}
              onPress={() => setPendingDecision(null)}
            />
            <Action
              label="Confirm decision"
              disabled={busy}
              onPress={() => {
                void decide(pendingDecision);
              }}
            />
          </View>
        </View>
      ) : (
        <View style={styles.actions}>
          {actions.map((action) => (
            <Action
              key={action.value}
              label={action.title}
              disabled={
                busy ||
                (["changes_requested", "rejected"].includes(action.value) &&
                  reason.trim().length < 8)
              }
              onPress={() => {
                setPendingDecision(action.value);
              }}
            />
          ))}
        </View>
      )}
    </Card>
  );
}

function AdminBusinesses({
  businesses,
  query,
  onQueryChange,
  onCreate,
}: {
  businesses: AdminBusiness[];
  query: string;
  onQueryChange: (value: string) => void;
  onCreate: () => void;
}) {
  const search = query.trim().toLowerCase();
  const matches = businesses.filter((business) =>
    [business.name, business.address].some((value) =>
      value.toLowerCase().includes(search),
    ),
  );
  return (
    <>
      <Text style={styles.note}>
        Create and publish business profiles here. Admin business management is
        limited to changing public visibility.
      </Text>
      <Action label="Create business listing" onPress={onCreate} />
      <TextInput
        accessibilityLabel="Search business listings"
        placeholder="Search business or location"
        value={query}
        onChangeText={onQueryChange}
        style={styles.input}
      />
      <List
        items={matches}
        empty="No business listings recorded."
        render={(business) => (
          <AdminBusinessCard key={business.id} business={business} />
        )}
      />
    </>
  );
}

function AdminBusinessCard({ business }: { business: AdminBusiness }) {
  const { changeBusinessVisibility } = useAdmin();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function updateVisibility() {
    setBusy(true);
    setError(null);
    try {
      await changeBusinessVisibility(business.id, !business.isPublic);
      setConfirming(false);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Business visibility could not be changed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <Text style={styles.cardTitle}>{business.name}</Text>
      <Text style={styles.meta}>{business.address}</Text>
      <Text style={styles.meta}>
        {business.services.length} service(s) ·{" "}
        {business.isPublic ? "Public" : "Hidden"}
      </Text>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {confirming ? (
        <View style={styles.confirmBox}>
          <Text style={styles.body}>
            {business.isPublic
              ? "Hide this business from public browsing?"
              : "Make this business visible in public browsing?"}
          </Text>
          <View style={styles.actions}>
            <Action
              label="Cancel"
              disabled={busy}
              onPress={() => setConfirming(false)}
            />
            <Action
              label={business.isPublic ? "Confirm hide" : "Confirm publish"}
              disabled={busy}
              onPress={() => {
                void updateVisibility();
              }}
            />
          </View>
        </View>
      ) : (
        <Action
          label={business.isPublic ? "Hide from public" : "Make public"}
          disabled={busy}
          onPress={() => setConfirming(true)}
        />
      )}
    </Card>
  );
}

function ProviderCard({ item, application }: { item: Provider; application?: Application }) {
  const { changeStatus } = useAdmin();
  const [reason, setReason] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<{
    kind: string;
    value: string | boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const transitions = [
    {
      kind: "verification",
      current: item.verification_status ?? "unverified",
      values: {
        unverified: ["pending"],
        pending: ["verified", "unverified"],
        verified: ["revoked"],
        revoked: ["pending"],
      },
    },
    {
      kind: "partnership",
      current: item.partnership_status ?? "non_partner",
      values: {
        non_partner: ["active_partner"],
        active_partner: ["former_partner"],
        former_partner: ["active_partner"],
      },
    },
    {
      kind: "operational",
      current: item.operational_status ?? "inactive",
      values: {
        inactive: ["active", "suspended"],
        active: ["inactive", "suspended"],
        suspended: ["inactive", "active"],
      },
    },
  ];
  async function update(kind: string, value: string | boolean) {
    setBusy(true);
    setError(null);
    try {
      await changeStatus(item.id, kind, value, reason);
      setReason("");
      setPendingAction(null);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Status update failed.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <Text style={styles.cardTitle}>
        {item.sitter_name ?? item.business_name ?? item.email ?? item.id}
      </Text>
      <Text style={styles.meta}>
        {label(item.active_role)} · {item.email ?? item.id}
      </Text>
      {item.active_role === "pet_sitter" ? (
        <Text style={styles.meta}>
          Classification: {label(item.provider_classification)}
        </Text>
      ) : (
        <Text style={styles.meta}>
          Address: {item.business_address ?? "Not recorded"}
        </Text>
      )}
      <Text style={styles.meta}>
        Application: {label(item.application_status)} · Verification:{" "}
        {label(item.verification_status)} · Partnership:{" "}
        {label(item.partnership_status)}
      </Text>
      <Text style={styles.meta}>
        {item.active_role === "pet_sitter"
          ? `Public: ${item.publicly_eligible ? "Listed" : "Hidden"}`
          : `Operation: ${label(item.operational_status)} · Launch: ${item.launch_eligible ? "Eligible" : "Not designated"} · Public: ${item.publicly_eligible ? "Listed" : "Hidden"}`}
      </Text>
      {item.active_role === "pet_sitter" ? (
        <Text style={styles.meta}>
          Bookings: {item.booking_count} total, {item.open_booking_count} open
        </Text>
      ) : null}
      {item.active_role === "pet_sitter" ? <>
        <Action label={detailsOpen ? "Hide provider details" : "View provider details"}
          onPress={() => setDetailsOpen((open) => !open)} />
        {detailsOpen ? <>
          <Text style={styles.body}>{application?.sitter_profile?.description ?? "No description recorded."}</Text>
          <Text style={styles.meta}>Address: {application?.sitter_profile?.address ?? "Not recorded"}</Text>
          <Text style={styles.meta}>Services: {application?.sitter_profile?.listing?.services
            ?.map((service) => service.name).join(", ") || "Not configured"}</Text>
        </> : null}
      </> : null}
      {item.active_role === "pet_sitter" ? (
        <AdminCatalogPreview providerId={item.id} />
      ) : null}
      <TextInput
        accessibilityLabel="Administrative action reason"
        placeholder={item.active_role === "pet_sitter" ? "Optional visibility note" : "Reason for status change (at least 8 characters)"}
        multiline
        value={reason}
        onChangeText={setReason}
        style={styles.input}
      />
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {pendingAction ? (
        <View style={styles.confirmBox}>
          <Text style={styles.body}>
            Confirm {label(pendingAction.kind)} →{" "}
            {typeof pendingAction.value === "boolean"
              ? pendingAction.value
                ? "designated"
                : "removed"
              : label(pendingAction.value)}{" "}
            for{" "}
            {item.sitter_name ?? item.business_name ?? item.email ?? item.id}?
          </Text>
          <Text style={styles.meta}>
            Reason: {reason.trim() || (item.active_role === "pet_sitter" ? "Visibility change" : "Required before confirming")}
          </Text>
          <View style={styles.actions}>
            <Action
              label="Keep current status"
              disabled={busy}
              onPress={() => setPendingAction(null)}
            />
            <Action
              label="Confirm status change"
              disabled={busy || (item.active_role !== "pet_sitter" && reason.trim().length < 8)}
              onPress={() => {
                void update(pendingAction.kind, pendingAction.value);
              }}
            />
          </View>
        </View>
      ) : null}
      {item.active_role !== "pet_sitter" && transitions.map((transition) => (
        <View key={transition.kind} style={styles.statusRow}>
          <Text style={styles.statusLabel}>{label(transition.kind)}</Text>
          <View style={styles.actions}>
            {(
              transition.values[
                transition.current as keyof typeof transition.values
              ] ?? []
            ).map((next) => (
              <Action
                key={next}
                label={label(next)}
                disabled={busy || reason.trim().length < 8}
                onPress={() => {
                  setPendingAction({ kind: transition.kind, value: next });
                }}
              />
            ))}
          </View>
        </View>
      ))}
      <View style={styles.statusRow}>
        <Text style={styles.statusLabel}>{item.active_role === "pet_sitter" ? "Public visibility" : "Launch designation"}</Text>
        <Action
          label={item.active_role === "pet_sitter"
            ? item.launch_eligible ? "Turn OFF" : "Turn ON"
            : item.launch_eligible ? "Remove" : "Designate"}
          disabled={busy || (item.active_role !== "pet_sitter" && reason.trim().length < 8)}
          onPress={() => {
            setPendingAction({ kind: "launch", value: !item.launch_eligible });
          }}
        />
      </View>
    </Card>
  );
}

function AdminCatalogPreview({ providerId }: { providerId: string }) {
  const [catalog, setCatalog] = useState<ProviderCatalog | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function load() {
    setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<{ catalog: ProviderCatalog | null }>(
        `/v1/admin/provider-catalog/${encodeURIComponent(providerId)}`,
      );
      setCatalog(result.catalog);
      setOpen(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Provider pricing could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <View style={styles.catalogPreview}>
      <Action
        label={
          open ? "Refresh current pricing" : "View current services & pricing"
        }
        disabled={loading}
        onPress={() => {
          void load();
        }}
      />
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {loading ? <ActivityIndicator color={colors.primary} /> : null}
      {open && !catalog ? (
        <Text style={styles.meta}>No provider catalog saved yet.</Text>
      ) : null}
      {open && catalog ? (
        <>
          <Text style={styles.meta}>
            Current catalog version {catalog.version}. Pricing is managed by
            this provider.
          </Text>
          {!catalog.services.length ? (
            <Text style={styles.meta}>No services saved.</Text>
          ) : null}
          {catalog.services.map((service) => (
            <View key={service.id} style={styles.catalogItem}>
              <Text style={styles.statusLabel}>
                {service.name} · {service.active ? "Active" : "Inactive"}
              </Text>
              <Text style={styles.meta}>
                {advertisedPriceText(service.advertisedPrice)}
                {service.advertisedBasis
                  ? ` / ${service.advertisedBasis.join(" + ")}`
                  : service.advertisedPrice?.method === "quotation"
                    ? ""
                    : " · billing unit unresolved"}
              </Text>
              <Text style={styles.meta}>
                Pet types: {service.petTypes?.join(", ") || "Not configured"} ·{" "}
                {service.durationOptions.length} duration option(s)
              </Text>
              {service.sizeSurcharges
                .filter((fee) => fee.state === "configured")
                .map((fee) => (
                  <Text
                    key={`${fee.policyId}:${fee.bandLabel}`}
                    style={styles.meta}
                  >
                    {fee.bandLabel} size fee: ₱{pesosText(fee.amountCentavos)} /{" "}
                    {fee.billingBasis.join(" + ")}
                  </Text>
                ))}
              <Text style={styles.meta}>
                Additional-pet fee:{" "}
                {service.additionalPetFee?.state === "configured"
                  ? `₱${pesosText(service.additionalPetFee.amountCentavos)} / ${service.additionalPetFee.billingBasis.join(" + ")} (not auto-charged)`
                  : service.additionalPetFee?.state === "not_applicable"
                    ? "Not applicable"
                    : "Unconfigured"}
              </Text>
            </View>
          ))}
          {catalog.addOns.length ? (
            <Text style={styles.statusLabel}>Add-ons</Text>
          ) : null}
          {catalog.addOns.map((addOn) => (
            <Text key={addOn.id} style={styles.meta}>
              {addOn.name} · {addOn.active ? "Active" : "Inactive"} ·{" "}
              {advertisedPriceText(addOn.advertisedPrice)}
              {addOn.advertisedBasis
                ? ` / ${addOn.advertisedBasis.join(" + ")}`
                : ""}
            </Text>
          ))}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  shell: { flex: 1, flexDirection: "row" },
  sidebar: {
    width: 235,
    padding: spacing.xl,
    gap: spacing.sm,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    backgroundColor: colors.surface,
  },
  sidebarTitle: {
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    color: colors.textMuted,
    fontFamily: fontFamily.bold,
    fontSize: 11,
  },
  scroll: { flex: 1 },
  content: {
    width: "100%",
    maxWidth: 920,
    alignSelf: "center",
    padding: spacing.xl,
    paddingBottom: layout.floatingNavClearance,
  },
  desktopContent: { padding: spacing.xxxl, paddingBottom: spacing.xxxl },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xl,
  },
  headingText: { flex: 1 },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
  },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 28 },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  quickLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  navLink: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.input,
  },
  navActive: { backgroundColor: colors.primarySoft },
  navText: {
    color: colors.textMuted,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  navTextActive: { color: colors.primary },
  loader: { margin: spacing.xxxl },
  metrics: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    marginBottom: spacing.xxl,
  },
  metricsDesktop: { gap: spacing.lg },
  metric: {
    minWidth: 135,
    flexGrow: 1,
    flexBasis: "28%",
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
  },
  metricValue: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 29,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 19,
  },
  list: { gap: spacing.md },
  card: {
    gap: spacing.sm,
    marginBottom: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
  },
  cardTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 17 },
  meta: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  body: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  note: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    marginBottom: spacing.lg,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
    padding: spacing.md,
    color: colors.text,
    fontFamily: fontFamily.regular,
    textAlignVertical: "top",
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  filterChip: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterChipSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  filterText: {
    color: colors.textMuted,
    fontFamily: fontFamily.bold,
    fontSize: 12,
  },
  filterTextSelected: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 12,
  },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  action: {
    minHeight: layout.minimumTouchTarget,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.button,
    backgroundColor: colors.primarySoft,
  },
  actionText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  disabled: { opacity: 0.4 },
  statusRow: { gap: spacing.xs, marginTop: spacing.sm },
  confirmBox: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  catalogPreview: { gap: spacing.sm, marginTop: spacing.sm },
  catalogItem: {
    gap: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statusLabel: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
});
