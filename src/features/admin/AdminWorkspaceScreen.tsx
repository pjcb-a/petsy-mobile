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
  type StyleProp,
  type ViewStyle,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PetsyLogo } from "@/components/branding/PetsyLogo";
import { AdminLogoutButton } from "@/components/navigation/AdminLogoutButton";
import { NotificationButton } from "@/components/navigation/NotificationButton";
import { navigationConfig } from "@/components/navigation/navigationConfig";
import {
  advertisedPriceText,
  pesosText,
  type ProviderCatalog,
} from "@/features/sitterWorkspace/catalogTypes";
import { BusinessProfileForm } from "@/features/businesses/BusinessProfileForm";
import { apiRequest } from "@/lib/api";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { useAdmin, type Account, type Activity, type AdminBusiness, type Application, type Provider } from "./AdminStore";

type Section =
  | "overview"
  | "applications"
  | "sitters"
  | "businesses"
  | "accounts"
  | "activity"
  | "notifications"
  | "settings";
const sectionTitles: Record<Section, string> = {
  overview: "Overview",
  applications: "Provider applications",
  sitters: "Pet Sitters",
  businesses: "Pet Businesses",
  accounts: "Accounts",
  activity: "Activity",
  notifications: "Review queue",
  settings: "Settings",
};
const sectionDescriptions: Record<Section, string> = {
  overview: "A clear view of what needs attention across Petsy.",
  applications: "Review provider applications and record a decision.",
  sitters: "Monitor sitter eligibility, verification, and visibility.",
  businesses: "Manage Petsy’s public business directory.",
  accounts: "Review account access and migration status.",
  activity: "A record of administrative decisions and changes.",
  notifications: "Applications currently waiting for your review.",
  settings: "Manage your admin workspace and account access.",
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
    href: "/admin/settings" as const,
    icon: "settings-outline" as const,
  },
];
function label(value: string | null | undefined) {
  return (value ?? "Not set").replaceAll("_", " ");
}
function date(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString() : "Not recorded";
}
function reference(value: string) {
  return value.length > 10 ? `${value.slice(0, 8)}…` : value;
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
  const desktop = width >= 760;
  const wideLayout = width >= 1100;
  const overviewSplitLayout = width >= 1320;
  const sitterGridLayout = width >= 1350;
  const applications = dashboard?.applications ?? [];
  const providers = dashboard?.providers ?? [];
  const [query, setQuery] = useState("");
  const [creatingBusiness, setCreatingBusiness] = useState(false);
  const [filter, setFilter] = useState<
    "all" | "pending" | "approved" | "listed" | "suspended"
  >(section === "applications" ? "pending" : "all");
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
  return (
    <SafeAreaView edges={wideLayout ? ["top", "bottom"] : ["bottom"]} style={styles.safe}>
      <View style={[styles.shell, wideLayout && styles.shellWide]}>
        {wideLayout ? (
          <View style={styles.sidebar}>
            <View style={styles.sidebarBrand}>
              <PetsyLogo variant="inverse" size={38} showWordmark />
            </View>
            <Text style={styles.sidebarSectionLabel}>ADMIN WORKSPACE</Text>
            <View style={styles.sidebarLinks}>
              {navigationConfig.admin.items.map((item) => (
                <NavLink
                  key={item.id}
                  label={item.label}
                  icon={item.icon}
                  href={item.href}
                  active={item.href === `/admin${section === "overview" ? "" : `/${section}`}`}
                  sidebar
                />
              ))}
            </View>
            <View style={styles.sidebarDivider} />
            <View style={styles.sidebarLinks}>
              {auxiliaryLinks.map((item) => (
                <NavLink
                  key={item.href}
                  {...item}
                  active={item.href === `/admin/${section}`}
                  sidebar
                  badge={item.href === "/admin/notifications" ? reviewQueue.length : undefined}
                />
              ))}
            </View>
            <View style={styles.sidebarFooter}>
              <View style={styles.sidebarFooterMark}><Ionicons name="shield-checkmark" size={17} color={colors.secondary} /></View>
              <View style={styles.sidebarFooterCopy}>
                <Text style={styles.sidebarFooterTitle}>Petsy operations</Text>
                <Text style={styles.sidebarFooterCaption}>Admin console</Text>
              </View>
            </View>
          </View>
        ) : null}
        <View style={styles.workspaceMain}>
        {wideLayout ? (
          <View style={styles.topbar}>
            <View style={styles.breadcrumb}>
              <Text style={styles.breadcrumbMuted}>Workspace</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
              <Text style={styles.breadcrumbCurrent}>Administration</Text>
            </View>
            <View style={styles.topbarActions}>
              <NotificationButton onPress={() => router.push("/admin/notifications" as Href)} />
              <AdminLogoutButton />
            </View>
          </View>
        ) : null}
        {section === "businesses" && creatingBusiness ? (
          <BusinessProfileForm
            initial={null}
            save={createBusiness}
            afterSave="/admin/businesses"
            adminManaged
          />
        ) : (
        <>
        {desktop && !wideLayout ? (
          <View style={styles.desktopNavFrame}>
            <View style={styles.desktopNav}>
              <View style={styles.desktopNavGroup}>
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
              </View>
              <View style={styles.desktopNavDivider} />
              <View style={styles.desktopNavGroup}>
                {auxiliaryLinks.map((item) => (
                  <NavLink
                    key={item.href}
                    {...item}
                    active={item.href === `/admin/${section}`}
                  />
                ))}
              </View>
            </View>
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
              <Text style={styles.eyebrow}>ADMIN WORKSPACE</Text>
              <Text style={[styles.title, desktop && styles.titleDesktop]}>{sectionTitles[section]}</Text>
              <Text style={styles.subtitle}>{sectionDescriptions[section]}</Text>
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
              <View style={[styles.featureRow, overviewSplitLayout && styles.featureRowDesktop]}>
                <View style={[styles.attentionCard, overviewSplitLayout && styles.attentionCardWide]}>
                  <Ionicons name="paw" size={70} color={colors.secondary} style={styles.attentionDecoration} />
                  <View style={styles.attentionText}>
                    <View style={styles.priorityTag}><View style={styles.priorityDot} /><Text style={styles.attentionEyebrow}>YOUR NEXT PRIORITY</Text></View>
                    <Text style={styles.attentionTitle}>{dashboard.summary.pending_applications > 0 ? "Provider applications need your attention." : "Your review queue is clear."}</Text>
                    <Text style={styles.attentionDescription}>
                      {dashboard.summary.pending_applications > 0
                        ? `${dashboard.summary.pending_applications} application${dashboard.summary.pending_applications === 1 ? " is" : "s are"} ready for your decision.`
                        : "You’re all caught up. New applications will appear here."}
                    </Text>
                  </View>
                  <View style={styles.attentionAction}>
                    <View style={styles.attentionCountBubble}><Text style={styles.attentionCount}>{dashboard.summary.pending_applications}</Text></View>
                    <Action
                      label="Open reviews"
                      variant="highlight"
                      onPress={() => router.push("/admin/applications" as Href)}
                    />
                  </View>
                </View>
                <ActivityChart activity={dashboard.activity} wide={overviewSplitLayout} />
              </View>
              <View style={styles.metricHeading}><Text style={styles.groupLabel}>MARKETPLACE SNAPSHOT</Text><Text style={styles.metricCaption}>Live totals</Text></View>
              <View style={[styles.metrics, desktop && styles.metricsDesktop]}>
                <Metric
                  label="Awaiting review"
                  value={dashboard.summary.pending_applications}
                  icon="time-outline"
                  accent="yellow"
                  wide={desktop}
                />
                <Metric
                  label="Approved providers"
                  value={dashboard.summary.approved_providers}
                  icon="checkmark-circle-outline"
                  wide={desktop}
                />
                <Metric
                  label="Active sitters"
                  value={dashboard.summary.active_sitters}
                  icon="paw-outline"
                  wide={desktop}
                />
                <Metric
                  label="Active businesses"
                  value={dashboard.summary.active_businesses}
                  icon="storefront-outline"
                  wide={desktop}
                />
              </View>
              <View style={styles.secondaryMetrics}>
                <CompactMetric label="Restricted" value={dashboard.summary.restricted_accounts} icon="shield-outline" wide={desktop} />
                <CompactMetric label="Suspended" value={dashboard.summary.suspended_providers} icon="pause-circle-outline" wide={desktop} />
                <CompactMetric label="Bookings" value={bookingCount} icon="calendar-outline" wide={desktop} />
                <CompactMetric label="Open bookings" value={openBookingCount} icon="time-outline" wide={desktop} last />
              </View>
              <View style={[styles.overviewColumns, overviewSplitLayout && styles.overviewColumnsWide]}>
              <View style={styles.overviewColumn}>
              <SectionHeading
                title="Applications to review"
                onPress={() => router.push("/admin/applications" as Href)}
              />
              <Card style={styles.panel}>
              {applications
                .filter((item) =>
                  ["submitted", "under_review"].includes(
                    item.application_status,
                  ),
                )
                .slice(0, 3)
                .map((item) => (
                  <ApplicationSummaryRow key={item.id} item={item} />
                ))}
              {!applications.some((item) =>
                ["submitted", "under_review"].includes(item.application_status),
              ) ? (
                <Text style={styles.note}>
                  No applications need review right now.
                </Text>
              ) : null}
              </Card>
              </View>
              <View style={styles.overviewColumn}>
              <SectionHeading
                title="Recent administrative activity"
                onPress={() => router.push("/admin/activity" as Href)}
              />
              <Card style={styles.panel}>
              {dashboard.activity.slice(0, 4).map((item, index) => (
                <ActivityRow key={`${item.target_id}-${index}`} item={item} />
              ))}
              {!dashboard.activity.length ? (
                <Text style={styles.note}>
                  No administrative actions recorded.
                </Text>
              ) : null}
              </Card>
              </View>
              </View>
            </>
          ) : null}
          {dashboard && section === "applications" ? (
            <>
              <View style={styles.searchField}>
              <Ionicons name="search-outline" size={18} color={colors.textMuted} />
              <TextInput
                accessibilityLabel="Search applications"
                placeholder="Search applicant, role, or status"
                value={query}
                onChangeText={setQuery}
                style={styles.searchInput}
              />
              </View>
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
              <Text style={styles.resultCount}>{matchingApplications.length} application{matchingApplications.length === 1 ? "" : "s"}</Text>
              <List
                items={matchingApplications}
                empty="No provider applications recorded."
                render={(item) => <ApplicationCard key={item.id} item={item} />}
              />
            </>
          ) : null}
          {dashboard && section === "sitters" ? (
            <>
              <View style={styles.sitterIntro}>
                <View style={styles.sitterIntroIcon}>
                  <Ionicons name="paw" size={19} color={colors.primary} />
                </View>
                <View style={styles.sitterIntroCopy}>
                  <Text style={styles.sitterIntroTitle}>Provider roster</Text>
                  <Text style={styles.sitterIntroText}>Review readiness, trust checks, and public visibility at a glance.</Text>
                </View>
              </View>
              <View style={[styles.sitterControls, wideLayout && styles.sitterControlsWide]}>
                <View style={[styles.searchField, wideLayout && styles.sitterSearch]}>
                  <Ionicons name="search-outline" size={18} color={colors.textMuted} />
                  <TextInput
                    accessibilityLabel="Search providers"
                    placeholder="Search provider, classification, or status"
                    value={query}
                    onChangeText={setQuery}
                    style={styles.searchInput}
                  />
                </View>
                <View style={[styles.filterRow, wideLayout && styles.sitterFilters]}>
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
                <Text style={styles.resultCountInline}>{matchingProviders.filter((item) => item.active_role === "pet_sitter").length} sitters</Text>
              </View>
              {matchingProviders.filter((item) => item.active_role === "pet_sitter").length === 0 ? (
                <Text style={styles.note}>No providers recorded.</Text>
              ) : (
                <View style={sitterGridLayout ? styles.sitterGrid : styles.list}>
                  {matchingProviders.filter((item) => item.active_role === "pet_sitter").map((item) => (
                    <ProviderCard key={item.id} item={item} compact={sitterGridLayout}
                      application={dashboard.applications.find((application) => application.applicant_id === item.id)} />
                  ))}
                </View>
              )}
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
            <AdminAccounts
              accounts={dashboard.accounts}
              query={query}
              onQueryChange={setQuery}
            />
          ) : null}
          {dashboard && section === "activity" ? (
            <AdminActivity
              activities={dashboard.activity}
              query={query}
              onQueryChange={setQuery}
            />
          ) : null}
          {dashboard && section === "notifications" ? (
            <AdminReviewQueue
              applications={applications.filter((item) => reviewQueue.includes(item.id))}
              query={query}
              onQueryChange={setQuery}
            />
          ) : null}
          {dashboard && section === "settings" ? <AdminSettings /> : null}
        </ScrollView>
        </>
        )}
        </View>
      </View>
    </SafeAreaView>
  );
}

function AdminSettings() {
  return (
    <View style={styles.adminSettings}>
      <View style={styles.settingsHero}>
        <View style={styles.settingsHeroIcon}>
          <Ionicons name="shield-checkmark" size={26} color={colors.textOnPrimary} />
        </View>
        <View style={styles.settingsHeroCopy}>
          <Text style={styles.settingsHeroEyebrow}>PETSY OPERATIONS</Text>
          <Text style={styles.settingsHeroTitle}>Your workspace, at a glance.</Text>
          <Text style={styles.settingsHeroBody}>
            Admin access is active. Use the workspace navigation to manage reviews, providers, businesses, and account oversight.
          </Text>
        </View>
        <View style={styles.settingsAccessBadge}>
          <View style={styles.settingsAccessDot} />
          <Text style={styles.settingsAccessText}>Admin access</Text>
        </View>
      </View>

      <View style={styles.settingsSectionHeading}>
        <Text style={styles.settingsSectionTitle}>Workspace settings</Text>
        <Text style={styles.settingsSectionCaption}>Shortcuts to the areas you manage</Text>
      </View>
      <View style={styles.settingsShortcutGrid}>
        <SettingsShortcut
          icon="document-text-outline"
          title="Provider reviews"
          detail="Review applications and record decisions"
          onPress={() => router.push("/admin/applications" as Href)}
        />
        <SettingsShortcut
          icon="notifications-outline"
          title="Review queue"
          detail="Pick up submitted and in-review applications"
          onPress={() => router.push("/admin/notifications" as Href)}
        />
        <SettingsShortcut
          icon="time-outline"
          title="Admin activity"
          detail="See the history of administrative changes"
          onPress={() => router.push("/admin/activity" as Href)}
        />
      </View>

      <View style={styles.settingsInfoCard}>
        <View style={styles.settingsInfoIcon}>
          <Ionicons name="lock-closed-outline" size={20} color={colors.primary} />
        </View>
        <View style={styles.settingsInfoCopy}>
          <Text style={styles.settingsInfoTitle}>Account access</Text>
          <Text style={styles.settingsInfoBody}>
            Account permissions are managed by your assigned admin role. This page keeps account access read-only; sign out is available in the workspace header.
          </Text>
        </View>
        <StatusPill value="Admin" />
      </View>
    </View>
  );
}

function SettingsShortcut({
  icon,
  title,
  detail,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  detail: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={styles.settingsShortcut}>
      <View style={styles.settingsShortcutIcon}>
        <Ionicons name={icon} size={21} color={colors.primary} />
      </View>
      <Text style={styles.settingsShortcutTitle}>{title}</Text>
      <Text style={styles.settingsShortcutDetail}>{detail}</Text>
      <Ionicons name="arrow-forward" size={18} color={colors.primary} style={styles.settingsShortcutArrow} />
    </Pressable>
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
function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}
function Action({
  label: text,
  onPress,
  disabled = false,
  variant = "secondary",
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "secondary" | "primary" | "danger" | "highlight";
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.action,
        variant === "primary" && styles.actionPrimary,
        variant === "danger" && styles.actionDanger,
        variant === "highlight" && styles.actionHighlight,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[
        styles.actionText,
        variant === "primary" && styles.actionTextPrimary,
        variant === "danger" && styles.actionTextDanger,
        variant === "highlight" && styles.actionTextHighlight,
      ]}>{text}</Text>
    </Pressable>
  );
}
function NavLink({
  label: text,
  icon,
  href,
  active,
  sidebar = false,
  badge,
}: {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  href: string | Href;
  active: boolean;
  sidebar?: boolean;
  badge?: number;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={text}
      onPress={() => router.push(href as Href)}
      style={[styles.navLink, sidebar && styles.navLinkSidebar, active && (sidebar ? styles.navActiveSidebar : styles.navActive)]}
    >
      <Ionicons
        name={icon}
        size={sidebar ? 20 : 18}
        color={sidebar ? active ? colors.textOnPrimary : "#a8ced1" : active ? colors.primary : colors.textMuted}
      />
      <Text style={[styles.navText, sidebar && styles.navTextSidebar, active && (sidebar ? styles.navTextSidebarActive : styles.navTextActive)]}>{text}</Text>
      {badge && badge > 0 ? <View style={[styles.navBadge, sidebar && styles.navBadgeSidebar]}><Text style={styles.navBadgeText}>{badge}</Text></View> : null}
    </Pressable>
  );
}
function Metric({ label: text, value, icon, accent = "teal", wide = false }: { label: string; value: number; icon: React.ComponentProps<typeof Ionicons>["name"]; accent?: "teal" | "yellow"; wide?: boolean }) {
  return (
    <View style={[styles.metric, wide && styles.metricWide, accent === "yellow" && styles.metricYellow]}>
      <View style={styles.metricTop}>
        <View style={[styles.metricIcon, accent === "yellow" && styles.metricIconYellow]}>
          <Ionicons name={icon} size={22} color={colors.primary} />
        </View>
        <View style={styles.metricCopy}>
          <Text style={styles.metricValue}>{value}</Text>
          <Text style={styles.metricLabel}>{text}</Text>
        </View>
      </View>
    </View>
  );
}

function CompactMetric({ label: text, value, icon, wide = false, last = false }: { label: string; value: number; icon: React.ComponentProps<typeof Ionicons>["name"]; wide?: boolean; last?: boolean }) {
  return (
    <View style={[styles.compactMetric, wide && styles.compactMetricWide, last && styles.compactMetricLast]}>
      <View style={styles.compactMetricIcon}><Ionicons name={icon} size={16} color={colors.primary} /></View>
      <View style={styles.compactMetricCopy}>
        <Text style={styles.compactMetricValue}>{value}</Text>
        <Text style={styles.compactMetricLabel}>{text}</Text>
      </View>
    </View>
  );
}

function ActivityChart({ activity, wide = false }: { activity: Activity[]; wide?: boolean }) {
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today);
    day.setDate(today.getDate() - 6 + index);
    day.setHours(0, 0, 0, 0);
    const next = new Date(day);
    next.setDate(day.getDate() + 1);
    return {
      day,
      count: activity.filter((item) => {
        const occurredAt = new Date(item.occurred_at).getTime();
        return occurredAt >= day.getTime() && occurredAt < next.getTime();
      }).length,
    };
  });
  const maxCount = Math.max(...days.map((item) => item.count), 0);
  const total = days.reduce((count, item) => count + item.count, 0);
  const peakIndex = days.findIndex((item) => item.count === maxCount && maxCount > 0);

  return (
    <Card style={[styles.activityChartCard, wide && styles.activityChartCardWide]}>
      <View style={styles.activityChartHeader}>
        <View>
          <Text style={styles.activityChartTitle}>Admin activity</Text>
          <Text style={styles.activityChartCaption}>Actions over the last 7 days</Text>
        </View>
        <View style={styles.activityChartTotal}>
          <Text style={styles.activityChartValue}>{total}</Text>
          <Text style={styles.activityChartCaption}>actions</Text>
        </View>
      </View>
      <View style={styles.activityBars}>
        {days.map(({ day, count }, index) => {
          const height = maxCount ? Math.max(7, (count / maxCount) * 56) : 4;
          return (
            <View key={day.toISOString()} style={styles.activityBarColumn}>
              <View style={styles.activityBarTrack}>
                <View
                  style={[
                    styles.activityBar,
                    index === peakIndex && count > 0 && styles.activityBarPeak,
                    { height },
                  ]}
                />
              </View>
              <Text style={styles.activityBarLabel}>
                {day.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2)}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={styles.activityChartFooter}>
        <View style={styles.chartLegend}>
          <View style={styles.chartLegendDot} />
          <Text style={styles.activityChartCaption}>Recorded actions</Text>
        </View>
        <Text style={styles.activityChartCaption}>
          {maxCount ? `${days[peakIndex].count} at peak` : "No recent activity"}
        </Text>
      </View>
    </Card>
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

function ApplicationSummaryRow({ item }: { item: Application }) {
  const name = item.sitter_profile?.name ?? item.business_name ?? item.email ?? item.applicant_id;
  return (
    <View style={styles.summaryRow}>
      <InitialAvatar name={name} highlight={["submitted", "under_review"].includes(item.application_status)} />
      <View style={styles.summaryCopy}>
        <Text style={styles.cardTitle} numberOfLines={1}>{name}</Text>
        <Text style={styles.meta}>
          {label(item.intended_role)} · {item.submitted_at ? new Date(item.submitted_at).toLocaleDateString() : "Date not recorded"}
        </Text>
      </View>
      <StatusPill value={item.application_status} />
    </View>
  );
}

function ActivityRow({ item, showDivider = true }: { item: Activity; showDivider?: boolean }) {
  return (
    <View style={[styles.activityRow, !showDivider && styles.activityRowFlat]}>
      <View style={styles.activityIcon}>
        <Ionicons name="checkmark-done-outline" size={18} color={colors.primary} />
      </View>
      <View style={styles.activityCopy}>
        <Text style={styles.cardTitle} numberOfLines={1}>{label(item.action)}</Text>
        <Text style={styles.meta} numberOfLines={1}>
          {label(item.category)} · {date(item.occurred_at)}
        </Text>
      </View>
    </View>
  );
}

function StatusPill({ value }: { value: string }) {
  const normalized = value.toLowerCase();
  const positive = ["approved", "active", "verified", "public"].includes(normalized);
  const caution = ["submitted", "under_review", "pending", "hidden"].includes(normalized);
  const negative = ["rejected", "suspended", "revoked", "restricted"].includes(normalized);
  return (
    <View style={[styles.statusPill, positive && styles.statusPillPositive, caution && styles.statusPillCaution, negative && styles.statusPillNegative]}>
      <Text style={[styles.statusPillText, positive && styles.statusPillTextPositive, caution && styles.statusPillTextCaution, negative && styles.statusPillTextNegative]}>
        {label(value)}
      </Text>
    </View>
  );
}

function StatusField({ label: title, value, compact = false }: { label: string; value: string; compact?: boolean }) {
  const normalized = value.toLowerCase();
  const positive = ["approved", "active", "verified", "public", "visible"].includes(normalized);
  const caution = ["submitted", "under_review", "pending", "hidden", "enabled but not visible"].includes(normalized);
  const negative = ["rejected", "suspended", "revoked", "restricted"].includes(normalized);
  return (
    <View style={[styles.statusField, compact && styles.sitterStatusFieldCompact]}>
      <Text style={styles.statusFieldLabel}>{title}</Text>
      <View style={styles.statusFieldValueRow}>
        <View style={[styles.statusDot, positive && styles.statusDotPositive, caution && styles.statusDotCaution, negative && styles.statusDotNegative]} />
        <Text style={[styles.statusFieldValue, positive && styles.statusFieldValuePositive, caution && styles.statusFieldValueCaution, negative && styles.statusFieldValueNegative]}>{label(value)}</Text>
      </View>
    </View>
  );
}

function InitialAvatar({ name, highlight = false }: { name: string; highlight?: boolean }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase();
  return (
    <View accessible={false} style={[styles.avatar, highlight && styles.avatarHighlight]}>
      <Text style={[styles.avatarText, highlight && styles.avatarTextHighlight]}>{initials || "P"}</Text>
    </View>
  );
}

function ApplicationCard({ item, queue = false, queueIndex = 1 }: { item: Application; queue?: boolean; queueIndex?: number }) {
  const { review, dashboard } = useAdmin();
  const [reason, setReason] = useState("");
  const [pendingDecision, setPendingDecision] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [submittedInfoOpen, setSubmittedInfoOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const wideReviewDetails = width >= 1120;
  const name =
    item.sitter_profile?.name ??
    item.business_name ??
    item.email ??
    item.applicant_id;
  const sitterProvider = item.intended_role === "pet_sitter"
    ? dashboard?.providers.find((provider) => provider.id === item.applicant_id)
    : undefined;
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
      if (status === "approved" && item.intended_role === "pet_sitter") {
        router.push("/admin/sitters" as Href);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Decision failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card style={[styles.recordCard, queue && styles.queueRecordCard]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${reviewOpen ? "Collapse" : "Expand"} application review for ${name}`}
        accessibilityState={{ expanded: reviewOpen }}
        accessibilityHint="Shows the application profile and review actions"
        onPress={() => setReviewOpen((open) => !open)}
        style={[styles.applicationRow, queue && styles.queueApplicationRow]}
      >
        {queue ? <View style={styles.queueStep}><Text style={styles.queueStepText}>{String(queueIndex).padStart(2, "0")}</Text></View> : null}
        <View style={styles.recordIdentity}>
          <InitialAvatar name={name} highlight={["submitted", "under_review"].includes(item.application_status)} />
          <View style={styles.directoryIdentity}>
            <Text style={styles.cardTitle}>{name}</Text>
            <Text style={styles.meta}>{label(item.intended_role)} · {item.email ?? item.applicant_id} · {date(item.submitted_at)}</Text>
          </View>
        </View>
        <StatusPill value={item.application_status} />
        <Ionicons name={reviewOpen ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
      </Pressable>
      {reviewOpen ? <View style={styles.reviewPanel}>
      <View style={styles.reviewPanelHeading}>
        <View>
          <Text style={styles.reviewEyebrow}>APPLICATION PROFILE</Text>
          <Text style={styles.reviewPanelTitle}>{item.intended_role === "pet_sitter" ? "Sitter application" : "Business application"}</Text>
        </View>
        <Text style={styles.reviewSubmittedAt}>{item.submitted_at ? new Date(item.submitted_at).toLocaleDateString() : "Date not recorded"}</Text>
      </View>
      <View style={[styles.reviewFacts, wideReviewDetails && styles.reviewFactsWide]}>
        <ReviewFact label="Applicant" value={item.email ?? item.applicant_id} wide={wideReviewDetails} />
        <ReviewFact label="Provider type" value={item.intended_role === "pet_sitter" ? label(item.provider_classification) : "Pet business"} wide={wideReviewDetails} />
        <ReviewFact label="Location" value={item.intended_role === "pet_sitter" ? item.sitter_profile?.address ?? "Not recorded" : item.business_address ?? "Not recorded"} wide={wideReviewDetails} />
      </View>
      <View style={styles.reviewAbout}>
        <Text style={styles.reviewSectionTitle}>About</Text>
        <Text style={styles.body}>
          {item.intended_role === "pet_sitter"
            ? item.sitter_profile?.description ?? stringValue(item.submitted_information.description) ?? "No sitter profile submitted."
            : item.business_description ?? stringValue(item.submitted_information.description) ?? "No business description submitted."}
        </Text>
      </View>
      {Object.keys(item.submitted_information ?? {}).length ? (
        <View style={styles.submittedDetailsCard}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: submittedInfoOpen }}
            onPress={() => setSubmittedInfoOpen((open) => !open)}
            style={styles.submittedDetailsToggle}
          >
            <View style={styles.submittedDetailsIcon}><Ionicons name="document-text-outline" size={20} color={colors.primary} /></View>
            <View style={styles.submittedDetailsCopy}>
              <Text style={styles.submittedDetailsTitle}>Submitted details</Text>
              <Text style={styles.meta}>Care, services, availability and contact information</Text>
            </View>
            <Ionicons name={submittedInfoOpen ? "chevron-up" : "chevron-down"} size={20} color={colors.primary} />
          </Pressable>
          {submittedInfoOpen ? (
            <SubmittedInformationDetails information={item.submitted_information} wide={wideReviewDetails} />
          ) : null}
        </View>
      ) : null}
      {item.intended_role === "pet_sitter" && item.application_status === "approved" ? (
        <View style={styles.reviewAbout}>
          <Text style={styles.reviewSectionTitle}>
            {sitterProvider?.publicly_eligible ? "Visible to Pet Owners" : "Next step: public visibility"}
          </Text>
          <Text style={styles.body}>
            {sitterProvider?.publicly_eligible
              ? "This sitter is approved and currently appears in Pet Owner discovery."
              : "Application approval grants workspace access. To list this sitter for Pet Owners, open Pet Sitters → Manage and enable public visibility after the profile, services, and applicable calendar are ready."}
          </Text>
          {!sitterProvider?.publicly_eligible ? (
            <Action
              label="Open Pet Sitters"
              onPress={() => router.push("/admin/sitters" as Href)}
            />
          ) : null}
        </View>
      ) : null}
      {actions.some((action) => action.value !== "under_review") ? (
        <View style={styles.reasonGroup}>
          <Text style={styles.fieldLabel}>Decision reason</Text>
          <TextInput
            accessibilityLabel="Decision reason"
            placeholder="Add a reason for a rejection or requested changes"
            multiline
            value={reason}
            onChangeText={setReason}
            style={[styles.input, styles.reasonInput]}
          />
          <Text style={styles.helperText}>At least 8 characters are required for rejection or requested changes.</Text>
        </View>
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
              variant="primary"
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
              variant={action.value === "rejected" || action.value === "changes_requested" ? "danger" : "primary"}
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
      </View> : null}
    </Card>
  );
}

type QueueFilter = "all" | "submitted" | "under_review";

function AdminReviewQueue({
  applications,
  query,
  onQueryChange,
}: {
  applications: Application[];
  query: string;
  onQueryChange: (value: string) => void;
}) {
  const { width } = useWindowDimensions();
  const [activeFilter, setActiveFilter] = useState<QueueFilter>("all");
  const submittedCount = applications.filter((item) => item.application_status === "submitted").length;
  const inReviewCount = applications.filter((item) => item.application_status === "under_review").length;
  const search = query.trim().toLowerCase();
  const matches = applications
    .filter((item) =>
      (activeFilter === "all" || item.application_status === activeFilter) &&
      (!search || [item.email, item.sitter_profile?.name, item.business_name, item.intended_role, item.application_status]
        .some((value) => value?.toLowerCase().includes(search))),
    )
    .sort((a, b) => a.application_status === b.application_status
      ? new Date(a.submitted_at ?? 0).getTime() - new Date(b.submitted_at ?? 0).getTime()
      : a.application_status === "submitted" ? -1 : 1);
  const filters: { key: QueueFilter; title: string }[] = [
    { key: "all", title: "All" },
    { key: "submitted", title: "Submitted" },
    { key: "under_review", title: "In review" },
  ];
  return (
    <>
      <View style={[styles.queueBanner, width < 620 && styles.queueBannerStacked]}>
        <View style={styles.queueBannerIcon}><Ionicons name="notifications" size={22} color={colors.secondary} /></View>
        <View style={styles.queueBannerCopy}>
          <Text style={styles.queueBannerEyebrow}>REVIEW WORKSPACE</Text>
          <Text style={styles.queueBannerTitle}>{applications.length ? `${applications.length} application${applications.length === 1 ? "" : "s"} need your attention` : "Your queue is clear"}</Text>
          <Text style={styles.queueBannerText}>Open an application to review the profile and record a decision.</Text>
        </View>
        <View style={[styles.queueBannerStats, width < 620 && styles.queueBannerStatsStacked]}>
          <View style={styles.queueBannerStat}><Text style={styles.queueBannerValue}>{submittedCount}</Text><Text style={styles.queueBannerLabel}>submitted</Text></View>
          <View style={styles.queueBannerDivider} />
          <View style={styles.queueBannerStat}><Text style={styles.queueBannerValue}>{inReviewCount}</Text><Text style={styles.queueBannerLabel}>in review</Text></View>
        </View>
      </View>
      <View style={[styles.queueToolbar, width >= 760 && styles.queueToolbarWide]}>
        <View style={[styles.searchField, styles.queueSearch]}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            accessibilityLabel="Search the review queue"
            placeholder="Search applicant, role, or status"
            value={query}
            onChangeText={onQueryChange}
            style={styles.searchInput}
          />
        </View>
        <View style={styles.queueFilters}>
          {filters.map((filterItem) => (
            <Pressable
              key={filterItem.key}
              accessibilityRole="button"
              accessibilityState={{ selected: activeFilter === filterItem.key }}
              onPress={() => setActiveFilter(filterItem.key)}
              style={[styles.filterChip, styles.queueFilterTab, activeFilter === filterItem.key && styles.filterChipSelected]}
            >
              <Text style={activeFilter === filterItem.key ? styles.filterTextSelected : styles.filterText}>{filterItem.title}</Text>
              <Text style={styles.queueFilterCount}>{filterItem.key === "all" ? applications.length : filterItem.key === "submitted" ? submittedCount : inReviewCount}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.queueResultsHeading}>
        <View style={styles.queueResultsCopy}>
          <Text style={styles.queueResultsTitle}>Applications to review</Text>
          <Text style={styles.queueResultsSubtitle}>Expand a record to inspect the profile and choose an outcome.</Text>
        </View>
        <Text style={styles.queueResultsCount}>{matches.length} {matches.length === 1 ? "application" : "applications"}</Text>
      </View>
      {!matches.length ? (
        <View style={styles.queueEmpty}>
          <View style={styles.queueEmptyIcon}><Ionicons name="checkmark-done" size={22} color={colors.success} /></View>
          <Text style={styles.queueEmptyTitle}>{applications.length ? "No matching applications" : "Nothing waiting for review"}</Text>
          <Text style={styles.queueEmptyText}>{applications.length ? "Try another search or status filter." : "New submissions will appear here when they arrive."}</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {matches.map((item, index) => <ApplicationCard key={item.id} item={item} queue queueIndex={index + 1} />)}
        </View>
      )}
    </>
  );
}

type ReviewDetail = { label: string; value: string };

function objectValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function stringValue(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function readableValue(value: unknown): string | null {
  if (typeof value === "string") return value.trim() || null;
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : null;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) {
    const values = value.map(readableValue).filter((entry): entry is string => Boolean(entry));
    return values.length ? values.join(", ") : null;
  }
  return null;
}

function detailLabel(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll(/[_-]+/g, " ")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function flattenDetails(value: unknown, key: string, result: ReviewDetail[]) {
  if (Array.isArray(value)) {
    const simpleValue = readableValue(value);
    if (simpleValue) result.push({ label: detailLabel(key), value: simpleValue });
    else value.forEach((entry, index) => flattenDetails(entry, `${key} ${index + 1}`, result));
    return;
  }
  if (value && typeof value === "object") {
    Object.entries(value as Record<string, unknown>).forEach(([childKey, childValue]) =>
      flattenDetails(childValue, childKey, result),
    );
    return;
  }
  const readable = readableValue(value);
  if (readable) result.push({ label: detailLabel(key), value: readable });
}

function ReviewFact({ label: title, value, compact = false, wide = false }: { label: string; value: string; compact?: boolean; wide?: boolean }) {
  return (
    <View style={[styles.reviewFact, wide && styles.reviewFactWide, compact && styles.reviewFactCompact]}>
      <Text style={styles.reviewFactLabel}>{title}</Text>
      <Text style={styles.reviewFactValue}>{value}</Text>
    </View>
  );
}

function SubmittedInformationDetails({ information, wide }: { information: Record<string, unknown>; wide: boolean }) {
  const listing = objectValue(information.listing);
  const schedule = objectValue(information.schedule);
  const rawPetTypes = listing.petTypes ?? information.petTypes;
  const petTypes = Array.isArray(rawPetTypes)
    ? rawPetTypes.filter((value: unknown): value is string => typeof value === "string")
    : [];
  const maxPets = typeof listing.maxPets === "number"
    ? `${listing.maxPets}${listing.maxPetsPlus === true ? "+" : ""} pets`
    : null;
  const experience = typeof listing.experienceYears === "number"
    ? `${listing.experienceYears}${listing.experienceYearsPlus === true ? "+" : ""} years`
    : null;
  const overnight = typeof listing.longStayNights === "number"
    ? listing.longStayNights > 0 ? `Up to ${listing.longStayNights} nights` : "Not offered"
    : null;
  const meetAndGreet = typeof listing.introAvailable === "boolean"
    ? listing.introAvailable ? "Available" : "Not offered"
    : null;
  const careFacts: ReviewDetail[] = [
    maxPets ? { label: "Capacity", value: maxPets } : null,
    experience ? { label: "Experience", value: experience } : null,
    overnight ? { label: "Overnight stays", value: overnight } : null,
    meetAndGreet ? { label: "Meet & greet", value: meetAndGreet } : null,
    petTypes.length ? { label: "Pets accepted", value: petTypes.join(", ") } : null,
  ].filter((detail): detail is ReviewDetail => detail !== null);
  const careApproach = stringValue(listing.careApproach);
  const rawServices = Array.isArray(listing.services) ? listing.services : Array.isArray(information.services) ? information.services : [];
  const services = rawServices.map((service) => objectValue(service)).map((service) => ({
    name: stringValue(service.name),
    description: stringValue(service.description),
    unit: stringValue(service.unit),
    price: typeof service.price === "number" ? service.price : null,
  })).filter((service) => service.name);
  const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const weeklyRanges = objectValue(schedule.weeklyRanges);
  const availability = Object.entries(weeklyRanges).sort(([a], [b]) => Number(a) - Number(b)).flatMap(([day, value]) => {
    const range = objectValue(value);
    const start = stringValue(range.start);
    const end = stringValue(range.end);
    if (!start || !end) return [];
    return [{ day: weekdayNames[Number(day)] ?? detailLabel(day), hours: `${start}–${end}${range.overnight === true ? " · overnight" : ""}` }];
  });
  const scheduleDays = Array.isArray(schedule.weekdays)
    ? schedule.weekdays.map((day) => typeof day === "number" ? weekdayNames[day] : stringValue(day)).filter((day): day is string => Boolean(day))
    : [];
  const dateAvailability = Array.isArray(schedule.dates)
    ? schedule.dates.map((day) => stringValue(day)).filter((day): day is string => Boolean(day))
    : [];
  const contactDetails: ReviewDetail[] = [
    stringValue(information.representativeName) ? { label: "Representative", value: stringValue(information.representativeName)! } : null,
    stringValue(information.contactEmail) ? { label: "Contact email", value: stringValue(information.contactEmail)! } : null,
    stringValue(information.contactPhone) ? { label: "Phone", value: stringValue(information.contactPhone)! } : null,
    stringValue(information.coverage) ? { label: "Coverage area", value: stringValue(information.coverage)! } : null,
  ].filter((detail): detail is ReviewDetail => detail !== null);
  const knownTopLevel = new Set(["name", "address", "description", "listing", "schedule", "petTypes", "services", "representativeName", "contactEmail", "contactPhone", "coverage"]);
  const knownListing = new Set(["maxPets", "maxPetsPlus", "experienceYears", "experienceYearsPlus", "longStayNights", "introAvailable", "petTypes", "careApproach", "services"]);
  const knownSchedule = new Set(["mode", "dates", "weekdays", "weeklyRanges", "weeklyTimeSlots"]);
  const additionalDetails: ReviewDetail[] = [];
  Object.entries(information).filter(([key]) => !knownTopLevel.has(key)).forEach(([key, value]) => flattenDetails(value, key, additionalDetails));
  Object.entries(listing).filter(([key]) => !knownListing.has(key)).forEach(([key, value]) => flattenDetails(value, key, additionalDetails));
  Object.entries(schedule).filter(([key]) => !knownSchedule.has(key)).forEach(([key, value]) => flattenDetails(value, key, additionalDetails));

  return (
    <View style={styles.submittedDetailsContent}>
      {careFacts.length || careApproach ? (
        <View style={styles.reviewDetailsSection}>
          <Text style={styles.reviewSectionTitle}>Pet care</Text>
          {careFacts.length ? <View style={[styles.reviewFacts, wide && styles.reviewFactsWide]}>{careFacts.map((fact) => <ReviewFact key={fact.label} {...fact} compact wide={wide} />)}</View> : null}
          {careApproach ? <View style={styles.reviewNote}><Text style={styles.reviewFactLabel}>Care approach</Text><Text style={styles.body}>{careApproach}</Text></View> : null}
        </View>
      ) : null}
      {services.length ? (
        <View style={styles.reviewDetailsSection}>
          <Text style={styles.reviewSectionTitle}>Services offered</Text>
          <View style={styles.serviceReviewList}>
            {services.map((service, index) => (
              <View key={`${service.name}-${index}`} style={styles.serviceReviewRow}>
                <View style={styles.serviceReviewIcon}><Ionicons name="paw-outline" size={18} color={colors.primary} /></View>
                <View style={styles.serviceReviewCopy}>
                  <Text style={styles.serviceReviewTitle}>{service.name}</Text>
                  <Text style={styles.meta}>{[service.description, service.unit].filter(Boolean).join(" · ") || "Service details not provided"}</Text>
                </View>
                {service.price !== null ? <Text style={styles.serviceReviewPrice}>₱{service.price}{service.unit ? ` / ${service.unit}` : ""}</Text> : null}
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {availability.length || scheduleDays.length || dateAvailability.length ? (
        <View style={styles.reviewDetailsSection}>
          <Text style={styles.reviewSectionTitle}>Availability</Text>
          {availability.length ? <View style={[styles.availabilityGrid, wide && styles.availabilityGridWide]}>{availability.map((row) => <View key={row.day} style={styles.availabilityRow}><Text style={styles.availabilityDay}>{row.day.slice(0, 3)}</Text><Text style={styles.availabilityHours}>{row.hours}</Text></View>)}</View> : <ReviewFact label={schedule.mode === "weekly" ? "Weekly availability" : "Available dates"} value={dateAvailability.join(", ") || scheduleDays.join(", ")} compact wide={wide} />}
        </View>
      ) : null}
      {contactDetails.length ? (
        <View style={styles.reviewDetailsSection}>
          <Text style={styles.reviewSectionTitle}>Contact & coverage</Text>
          <View style={[styles.reviewFacts, wide && styles.reviewFactsWide]}>{contactDetails.map((detail) => <ReviewFact key={detail.label} {...detail} compact wide={wide} />)}</View>
        </View>
      ) : null}
      {additionalDetails.length ? (
        <View style={styles.reviewDetailsSection}>
          <Text style={styles.reviewSectionTitle}>Other submitted information</Text>
          <View style={[styles.reviewFacts, wide && styles.reviewFactsWide]}>{additionalDetails.map((detail, index) => <ReviewFact key={`${detail.label}-${index}`} {...detail} compact wide={wide} />)}</View>
        </View>
      ) : null}
      {!careFacts.length && !careApproach && !services.length && !availability.length && !scheduleDays.length && !dateAvailability.length && !contactDetails.length && !additionalDetails.length ? (
        <Text style={styles.note}>No additional application details were submitted.</Text>
      ) : null}
    </View>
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
  const { width } = useWindowDimensions();
  const gridLayout = width >= 1350;
  const search = query.trim().toLowerCase();
  const matches = businesses.filter((business) =>
    [business.name, business.address].some((value) =>
      value.toLowerCase().includes(search),
    ),
  );
  const publicCount = businesses.filter((business) => business.isPublic).length;
  return (
    <>
      <View style={[styles.businessBanner, width < 620 && styles.businessBannerStacked]}>
        <View style={styles.businessBannerIcon}><Ionicons name="storefront" size={24} color={colors.secondary} /></View>
        <View style={styles.businessBannerCopy}>
          <Text style={styles.businessBannerEyebrow}>PETS IN YOUR NEIGHBORHOOD</Text>
          <Text style={styles.businessBannerTitle}>A directory built for local care</Text>
          <Text style={styles.businessBannerText}>Keep trusted pet services visible and easy to discover.</Text>
        </View>
        <View style={[styles.businessBannerStats, width < 620 && styles.businessBannerStatsStacked]}>
          <View style={styles.businessBannerStat}>
            <Text style={styles.businessBannerValue}>{businesses.length}</Text>
            <Text style={styles.businessBannerLabel}>businesses</Text>
          </View>
          <View style={styles.businessBannerDivider} />
          <View style={styles.businessBannerStat}>
            <Text style={styles.businessBannerValue}>{publicCount}</Text>
            <Text style={styles.businessBannerLabel}>public</Text>
          </View>
        </View>
      </View>
      <View style={[styles.businessToolbar, width >= 760 && styles.businessToolbarWide]}>
        <View style={[styles.searchField, styles.businessSearch]}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            accessibilityLabel="Search business listings"
            placeholder="Search business or location"
            value={query}
            onChangeText={onQueryChange}
            style={styles.searchInput}
          />
        </View>
        <Action label="＋  Add a business" variant="primary" onPress={onCreate} />
      </View>
      <View style={styles.businessResultsHeading}>
        <Text style={styles.businessResultsTitle}>Business listings</Text>
        <Text style={styles.businessResultsCount}>{matches.length} {matches.length === 1 ? "listing" : "listings"}</Text>
      </View>
      {matches.length === 0 ? (
        <Text style={styles.note}>No business listings recorded.</Text>
      ) : (
        <View style={gridLayout ? styles.sitterGrid : styles.list}>
          {matches.map((business) => (
            <AdminBusinessCard key={business.id} business={business} compact={gridLayout} />
          ))}
        </View>
      )}
    </>
  );
}

function AdminBusinessCard({ business, compact = false }: { business: AdminBusiness; compact?: boolean }) {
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
    <Card style={[styles.directoryCard, styles.businessCard, compact && styles.businessCardCompact]}>
      <View style={styles.businessCardHeading}>
        <View style={styles.businessIdentity}>
          <View style={styles.businessAvatar}><Ionicons name="paw" size={19} color={colors.primary} /></View>
          <View style={styles.directoryIdentity}>
            <Text style={styles.cardTitle} numberOfLines={1}>{business.name}</Text>
            <Text style={styles.businessAddress} numberOfLines={1}>{business.address}</Text>
          </View>
        </View>
        {!confirming ? (
          <Action
            label={business.isPublic ? "Hide listing" : "Publish"}
            disabled={busy}
            onPress={() => setConfirming(true)}
          />
        ) : null}
      </View>
      <View style={styles.businessCardMeta}>
        <StatusPill value={business.isPublic ? "Public" : "Hidden"} />
        <View style={styles.businessMetaDivider} />
        <Text style={styles.businessServiceCount}>{business.services.length} {business.services.length === 1 ? "service" : "services"}</Text>
      </View>
      {business.services.length > 0 ? (
        <View style={styles.businessServices}>
          {business.services.slice(0, compact ? 3 : 2).map((service) => (
            <View key={service.id} style={styles.businessServiceItem}>
              <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
              <Text style={styles.businessServiceName} numberOfLines={1}>{service.name}</Text>
            </View>
          ))}
          {business.services.length > (compact ? 3 : 2) ? <Text style={styles.businessMoreServices}>+{business.services.length - (compact ? 3 : 2)} more</Text> : null}
        </View>
      ) : null}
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
      ) : null}
    </Card>
  );
}

function AdminActivity({
  activities,
  query,
  onQueryChange,
}: {
  activities: Activity[];
  query: string;
  onQueryChange: (value: string) => void;
}) {
  const { width } = useWindowDimensions();
  const [categoryFilter, setCategoryFilter] = useState("all");
  const categories = Array.from(new Set(activities.map((item) => item.category))).sort();
  const search = query.trim().toLowerCase();
  const sorted = [...activities].sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime());
  const matches = sorted.filter((item) =>
    (categoryFilter === "all" || item.category === categoryFilter) &&
    (!search || [item.action, item.category, item.admin_id, item.target_id, item.reason]
      .some((value) => value?.toLowerCase().includes(search))),
  );
  return (
    <>
      <View style={[styles.activityBanner, width < 620 && styles.activityBannerStacked]}>
        <View style={styles.activityBannerIcon}><Ionicons name="time" size={22} color={colors.secondary} /></View>
        <View style={styles.activityBannerCopy}>
          <Text style={styles.activityBannerEyebrow}>ADMIN AUDIT TRAIL</Text>
          <Text style={styles.activityBannerTitle}>Every decision, in context</Text>
          <Text style={styles.activityBannerText}>Review what changed, when it happened, and which records were involved.</Text>
        </View>
        <View style={[styles.activityBannerCount, width < 620 && styles.activityBannerCountStacked]}><Text style={styles.activityBannerValue}>{activities.length}</Text><Text style={styles.activityBannerLabel}>recorded events</Text></View>
      </View>
      <View style={[styles.activityToolbar, width >= 760 && styles.activityToolbarWide]}>
        <View style={[styles.searchField, styles.activitySearch]}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            accessibilityLabel="Search administrative activity"
            placeholder="Search action, admin, target, or reason"
            value={query}
            onChangeText={onQueryChange}
            style={styles.searchInput}
          />
        </View>
        <View style={styles.activityFilters}>
          {["all", ...categories].map((category) => (
            <Pressable
              key={category}
              accessibilityRole="button"
              accessibilityState={{ selected: categoryFilter === category }}
              onPress={() => setCategoryFilter(category)}
              style={[styles.filterChip, categoryFilter === category && styles.filterChipSelected]}
            >
              <Text style={categoryFilter === category ? styles.filterTextSelected : styles.filterText}>{category === "all" ? "All activity" : label(category)}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.activityResultsHeading}>
        <Text style={styles.activityResultsTitle}>Activity history</Text>
        <Text style={styles.activityResultsCount}>{matches.length} {matches.length === 1 ? "event" : "events"}</Text>
      </View>
      {!matches.length ? (
        <Text style={styles.note}>No administrative actions match this search.</Text>
      ) : (
        <View style={styles.activityTimeline}>
          {matches.map((item, index) => <ActivityEvent key={`${item.target_id}-${item.occurred_at}-${index}`} item={item} last={index === matches.length - 1} />)}
        </View>
      )}
    </>
  );
}

function ActivityEvent({ item, last }: { item: Activity; last: boolean }) {
  const category = item.category.toLowerCase();
  const categoryIcon: React.ComponentProps<typeof Ionicons>["name"] = category.includes("application")
    ? "document-text"
    : category.includes("business")
      ? "storefront"
      : category.includes("provider")
        ? "paw"
        : category.includes("account") ? "person" : "shield-checkmark";
  const occurredAt = new Date(item.occurred_at);
  const dateLabel = Number.isNaN(occurredAt.getTime())
    ? "Date unavailable"
    : occurredAt.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  const timeLabel = Number.isNaN(occurredAt.getTime())
    ? ""
    : occurredAt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const title = label(item.action).replace(/^./, (character) => character.toUpperCase());
  return (
    <View style={styles.activityTimelineItem}>
      <View style={styles.activityRail}>
        <View style={styles.activityTimelineIcon}><Ionicons name={categoryIcon} size={17} color={colors.primary} /></View>
        {!last ? <View style={styles.activityTimelineLine} /> : null}
      </View>
      <Card style={styles.activityEvent}>
        <View style={styles.activityEventHeader}>
          <View style={styles.activityEventCopy}>
            <Text style={styles.activityEventCategory}>{label(item.category)} · ADMIN ACTION</Text>
            <Text style={styles.activityEventTitle}>{title}</Text>
          </View>
          <View style={styles.activityEventTime}>
            <Text style={styles.activityEventDate}>{dateLabel}</Text>
            <Text style={styles.activityEventClock}>{timeLabel}</Text>
          </View>
        </View>
        <View style={styles.activityEventDetails}>
          <View style={styles.activityEventDetail}><Ionicons name="person-outline" size={14} color={colors.primary} /><Text style={styles.activityEventDetailText}>Admin {reference(item.admin_id)}</Text></View>
          <View style={styles.activityEventDetail}><Ionicons name="document-outline" size={14} color={colors.primary} /><Text style={styles.activityEventDetailText}>Target {reference(item.target_id)}</Text></View>
        </View>
        {item.reason ? <Text style={styles.activityEventReason}>{item.reason}</Text> : null}
      </Card>
    </View>
  );
}

type AccountFilter = "all" | "restricted" | "resolution";

function AdminAccounts({
  accounts,
  query,
  onQueryChange,
}: {
  accounts: Account[];
  query: string;
  onQueryChange: (value: string) => void;
}) {
  const { width } = useWindowDimensions();
  const [activeFilter, setActiveFilter] = useState<AccountFilter>("all");
  const gridLayout = width >= 1350;
  const restricted = accounts.filter((account) =>
    ["restricted", "suspended"].includes((account.operational_status ?? "").toLowerCase()),
  ).length;
  const resolutionRequired = accounts.filter((account) => account.migration_resolution_required).length;
  const normalizedQuery = query.trim().toLowerCase();
  const matches = accounts.filter((account) => {
    const needsResolution = account.migration_resolution_required;
    const isRestricted = ["restricted", "suspended"].includes((account.operational_status ?? "").toLowerCase());
    return (
      (activeFilter !== "restricted" || isRestricted) &&
      (activeFilter !== "resolution" || needsResolution) &&
      (!normalizedQuery || [account.email, account.id, account.active_role]
        .some((value) => value?.toLowerCase().includes(normalizedQuery)))
    );
  });
  const filters: { key: AccountFilter; title: string }[] = [
    { key: "all", title: "All accounts" },
    { key: "restricted", title: "Restricted" },
    { key: "resolution", title: "Needs resolution" },
  ];
  return (
    <>
      <View style={[styles.accountBanner, width < 620 && styles.accountBannerStacked]}>
        <View style={styles.accountBannerIcon}><Ionicons name="shield-checkmark" size={23} color={colors.secondary} /></View>
        <View style={styles.accountBannerCopy}>
          <Text style={styles.accountBannerEyebrow}>ACCESS & MIGRATION</Text>
          <Text style={styles.accountBannerTitle}>Account directory</Text>
          <Text style={styles.accountBannerText}>Read-only account oversight. Legacy access issues are handled through an authorized resolution process.</Text>
        </View>
        <View style={[styles.accountBannerStats, width < 620 && styles.accountBannerStatsStacked]}>
          <View style={styles.accountBannerStat}><Text style={styles.accountBannerValue}>{accounts.length}</Text><Text style={styles.accountBannerLabel}>accounts</Text></View>
          <View style={styles.accountBannerDivider} />
          <View style={styles.accountBannerStat}><Text style={styles.accountBannerValue}>{restricted}</Text><Text style={styles.accountBannerLabel}>restricted</Text></View>
          <View style={styles.accountBannerDivider} />
          <View style={styles.accountBannerStat}><Text style={styles.accountBannerValue}>{resolutionRequired}</Text><Text style={styles.accountBannerLabel}>to resolve</Text></View>
        </View>
      </View>
      <View style={[styles.accountToolbar, width >= 760 && styles.accountToolbarWide]}>
        <View style={[styles.searchField, styles.accountSearch]}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            accessibilityLabel="Search accounts"
            placeholder="Search email, role, or account ID"
            value={query}
            onChangeText={onQueryChange}
            style={styles.searchInput}
          />
        </View>
        <View style={styles.accountFilters}>
          {filters.map((filterItem) => (
            <Pressable
              key={filterItem.key}
              accessibilityRole="button"
              accessibilityState={{ selected: activeFilter === filterItem.key }}
              onPress={() => setActiveFilter(filterItem.key)}
              style={[styles.filterChip, activeFilter === filterItem.key && styles.filterChipSelected]}
            >
              <Text style={activeFilter === filterItem.key ? styles.filterTextSelected : styles.filterText}>{filterItem.title}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.accountResultsHeading}>
        <Text style={styles.accountResultsTitle}>Accounts</Text>
        <Text style={styles.accountResultsCount}>{matches.length} {matches.length === 1 ? "account" : "accounts"}</Text>
      </View>
      {!matches.length ? (
        <Text style={styles.note}>No accounts match this search.</Text>
      ) : (
        <View style={gridLayout ? styles.accountGrid : styles.list}>
          {matches.map((account) => <AccountCard key={account.id} account={account} compact={gridLayout} />)}
        </View>
      )}
    </>
  );
}

function AccountCard({ account, compact }: { account: Account; compact: boolean }) {
  const accessStatus = account.operational_status ?? (account.migration_resolution_required ? "Resolution required" : "Resolved");
  const roleIcon: React.ComponentProps<typeof Ionicons>["name"] = account.active_role === "pet_sitter"
    ? "paw"
    : account.active_role === "pet_business_owner"
      ? "storefront"
      : account.active_role === "admin" ? "shield-checkmark" : "person";
  return (
    <Card style={[styles.accountCard, compact && styles.accountCardCompact]}>
      <View style={styles.accountCardHeading}>
        <View style={[styles.accountRoleIcon, account.migration_resolution_required && styles.accountRoleIconWarning]}>
          <Ionicons name={roleIcon} size={20} color={account.migration_resolution_required ? colors.warning : colors.primary} />
        </View>
        <View style={styles.accountIdentity}>
          <Text style={styles.cardTitle} numberOfLines={1}>{account.email ?? "Email unavailable"}</Text>
          <Text style={styles.accountRole} numberOfLines={1}>{label(account.active_role)}</Text>
        </View>
        <StatusPill value={accessStatus} />
      </View>
      <View style={styles.accountFacts}>
        <View style={styles.accountFact}>
          <Text style={styles.accountFactLabel}>ACCOUNT ID</Text>
          <Text style={styles.accountFactValue}>{reference(account.id)}</Text>
        </View>
        <View style={styles.accountFact}>
          <Text style={styles.accountFactLabel}>MIGRATION</Text>
          <View style={styles.accountMigrationValue}>
            <Ionicons
              name={account.migration_resolution_required ? "alert-circle" : "checkmark-circle"}
              size={16}
              color={account.migration_resolution_required ? colors.warning : colors.success}
            />
            <Text style={[styles.accountFactValue, account.migration_resolution_required && styles.accountFactWarning]}>
              {account.migration_resolution_required ? "Resolution required" : "Resolved"}
            </Text>
          </View>
        </View>
      </View>
    </Card>
  );
}

function ProviderCard({ item, application, compact = false }: { item: Provider; application?: Application; compact?: boolean }) {
  const { changeStatus } = useAdmin();
  const [reason, setReason] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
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
  const sitterVerificationReady = ["submitted", "under_review", "approved"].includes(item.application_status ?? "");
  const visibilityStatus = item.publicly_eligible
    ? "Visible"
    : item.launch_eligible ? "Enabled but not visible" : "Hidden";
  const visibilityBlockers = item.visibility_blockers ?? [];
  const activationBlockers = item.operation_activation_blockers ?? [];
  const pendingActionDescription = pendingAction?.kind === "launch" && item.active_role === "pet_sitter"
    ? pendingAction.value ? "make visible to Pet Owners" : "hide from Pet Owners"
    : pendingAction
      ? `${label(pendingAction.kind)} → ${typeof pendingAction.value === "boolean"
        ? pendingAction.value ? "designated" : "removed"
        : label(pendingAction.value)}`
      : "";
  const visibleTransitions = item.active_role === "pet_sitter"
    ? transitions.filter((transition) => transition.kind === "verification" || transition.kind === "operational")
    : transitions;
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
    <Card style={[styles.directoryCard, compact && styles.sitterCardCompact]}>
      <View style={styles.directoryHeading}>
        <InitialAvatar name={item.sitter_name ?? item.business_name ?? item.email ?? item.id} />
        <View style={styles.directoryIdentity}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.sitter_name ?? item.business_name ?? item.email ?? item.id}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {label(item.active_role)} · {item.email ?? item.id}
          </Text>
        </View>
        <Action
          label={manageOpen ? "Close" : "Manage"}
          onPress={() => setManageOpen((open) => !open)}
        />
      </View>
      <View style={[styles.statusFieldsRow, compact && styles.sitterStatusFieldsCompact]}>
        <StatusField compact={compact} label="Operations" value={item.operational_status ?? "Not set"} />
        <StatusField compact={compact} label="Application" value={item.application_status ?? "Not set"} />
        <StatusField compact={compact} label="Verification" value={item.active_role === "pet_sitter"
          ? item.verification_status ?? "unverified" : item.verification_status ?? "Not set"} />
        <StatusField compact={compact} label="Partnership" value={item.partnership_status ?? "Not set"} />
        <StatusField compact={compact} label={item.active_role === "pet_sitter" ? "Pet Owner visibility" : "Visibility"} value={item.active_role === "pet_sitter" ? visibilityStatus : item.publicly_eligible ? "Public" : "Hidden"} />
        {item.active_role === "pet_sitter" ? (
          <View style={[styles.bookingCountRow, compact && styles.sitterBookingCompact]}>
            <Ionicons name="calendar-outline" size={15} color={colors.primary} />
            <Text style={styles.inlineCount}>{item.booking_count} bookings · {item.open_booking_count} open</Text>
          </View>
        ) : null}
      </View>
      {manageOpen ? <View style={styles.managementPanel}>
      {item.active_role !== "pet_sitter" ? <Text style={styles.meta}>Address: {item.business_address ?? "Not recorded"} · Operation: {label(item.operational_status)}</Text> : null}
      {item.active_role === "pet_sitter" ? <Text style={styles.meta}>Classification: {label(item.provider_classification)} · Partnership: {label(item.partnership_status)}</Text> : null}
      {item.active_role === "pet_sitter" ? (
        <View style={styles.reviewAbout}>
          <Text style={styles.reviewSectionTitle}>
            {item.publicly_eligible
              ? "This sitter is visible to Pet Owners."
              : item.launch_eligible
                ? "Visibility is enabled, but the sitter is not yet discoverable."
                : item.visibility_can_enable
                  ? "Ready for the Admin to make visible."
                  : "Complete these steps before enabling visibility."}
          </Text>
          {visibilityBlockers.length ? visibilityBlockers.map((blocker) => (
            <Text key={blocker} style={styles.body}>• {blocker}</Text>
          )) : item.publicly_eligible ? (
            <Text style={styles.body}>Hiding the listing later will not remove the sitter’s workspace or booking history.</Text>
          ) : item.launch_eligible ? (
            <Text style={styles.body}>Check the sitter’s public eligibility and refresh the roster after completing setup.</Text>
          ) : null}
          {activationBlockers.length ? (
            <>
              <Text style={styles.reviewSectionTitle}>Operations cannot be activated yet</Text>
              {activationBlockers.map((blocker) => (
                <Text key={blocker} style={styles.body}>• {blocker}</Text>
              ))}
            </>
          ) : null}
        </View>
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
        placeholder="Reason for status change (at least 8 characters)"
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
            Confirm {pendingActionDescription}{" "}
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
              disabled={busy || (pendingAction.kind !== "launch" && reason.trim().length < 8)}
              onPress={() => {
                void update(pendingAction.kind, pendingAction.value);
              }}
            />
          </View>
        </View>
      ) : null}
      {item.active_role === "pet_sitter" && !sitterVerificationReady ? (
        <Text style={styles.meta}>
          Verification review is available after the Pet Sitter submits the application.
        </Text>
      ) : null}
      {item.active_role === "pet_sitter" && !sitterVerificationReady ? (
        <Text style={styles.meta}>Verification review is available after the Pet Sitter submits the application.</Text>
      ) : null}
      {visibleTransitions.filter((transition) =>
        transition.kind !== "verification" || item.active_role !== "pet_sitter" || sitterVerificationReady,
      ).map((transition) => (
        <View key={transition.kind} style={styles.statusRow}>
          <Text style={styles.statusLabel}>{transition.kind === "verification" ? "Verification status" : item.active_role === "pet_sitter" ? "Operations status" : label(transition.kind)}</Text>
          <View style={styles.actions}>
            {(
              transition.values[
                transition.current as keyof typeof transition.values
              ] ?? []
            ).map((next) => (
              <Action
                key={next}
                label={transition.kind === "verification"
                  ? next === "pending" ? "Start verification review"
                    : next === "verified" ? "Mark verified"
                      : next === "unverified" ? "Return to unverified"
                        : next === "revoked" ? "Revoke verification" : label(next)
                  : item.active_role === "pet_sitter"
                    ? next === "active" ? "Activate operations" : next === "suspended" ? "Suspend operations" : "Set operations inactive"
                    : label(next)}
                variant={item.active_role === "pet_sitter" && next === "active"
                  ? "primary"
                  : item.active_role === "pet_sitter" && next === "suspended"
                    ? "danger"
                    : "secondary"}
                disabled={busy || reason.trim().length < 8 ||
                  (item.active_role === "pet_sitter" && transition.kind === "operational" &&
                    next === "active" && item.operation_activation_can_enable === false)}
                onPress={() => {
                  setPendingAction({ kind: transition.kind, value: next });
                }}
              />
            ))}
          </View>
        </View>
      ))}
      <View style={styles.statusRow}>
        <Text style={styles.statusLabel}>{item.active_role === "pet_sitter" ? "Public visibility for Pet Owners" : "Launch designation"}</Text>
        <Action
          label={item.active_role === "pet_sitter"
            ? item.launch_eligible ? "Hide from Pet Owners" : item.visibility_can_enable ? "Make visible to Pet Owners" : "Visibility unavailable — review steps above"
            : item.launch_eligible ? "Remove" : "Designate"}
          variant={item.active_role === "pet_sitter"
            ? item.launch_eligible ? "danger" : "primary"
            : "secondary"}
          disabled={busy || (item.active_role === "pet_sitter" && !item.launch_eligible && !item.visibility_can_enable) || (item.active_role !== "pet_sitter" && reason.trim().length < 8)}
          onPress={() => {
            if (item.active_role === "pet_sitter") void update("launch", !item.launch_eligible);
            else setPendingAction({ kind: "launch", value: !item.launch_eligible });
          }}
        />
      </View>
      </View> : null}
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
  safe: { flex: 1, backgroundColor: colors.surfaceMuted },
  shell: { flex: 1, flexDirection: "column" },
  shellWide: { flexDirection: "row", backgroundColor: "#f5f7f6" },
  sidebar: { width: 248, flexShrink: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.lg, backgroundColor: "#004f59" },
  sidebarBrand: { minHeight: 70, justifyContent: "center", paddingHorizontal: spacing.sm, marginBottom: spacing.xxl },
  sidebarSectionLabel: { color: "#9fc9cc", fontFamily: fontFamily.extrabold, fontSize: 10, letterSpacing: 1.4, paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  sidebarLinks: { gap: spacing.xs },
  sidebarDivider: { height: 1, backgroundColor: "rgba(216,242,242,0.22)", marginVertical: spacing.xl },
  sidebarFooter: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, marginTop: "auto", borderRadius: 16, backgroundColor: "rgba(255,255,255,0.09)" },
  sidebarFooterMark: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: "rgba(248,232,122,0.15)" },
  sidebarFooterCopy: { flex: 1, gap: 2 },
  sidebarFooterTitle: { color: "#ffffff", fontFamily: fontFamily.bold, fontSize: 13 },
  sidebarFooterCaption: { color: "#a8ced1", fontFamily: fontFamily.regular, fontSize: 12 },
  workspaceMain: { flex: 1, minWidth: 0 },
  topbar: { minHeight: 72, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.xxxl, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  breadcrumb: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  breadcrumbMuted: { color: colors.textMuted, fontFamily: fontFamily.medium, fontSize: 14 },
  breadcrumbCurrent: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  topbarActions: { flexDirection: "row-reverse", alignItems: "center", gap: spacing.sm },
  desktopNavFrame: { width: "100%", borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  desktopNav: { width: "100%", maxWidth: 1220, minHeight: 64, alignSelf: "center", flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  desktopNavGroup: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.xs },
  desktopNavDivider: { width: 1, height: 28, backgroundColor: colors.border, marginHorizontal: spacing.xs },
  scroll: { flex: 1 },
  content: {
    width: "100%",
    maxWidth: 1220,
    alignSelf: "center",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: layout.floatingNavClearance,
  },
  desktopContent: { paddingHorizontal: spacing.xxxl, paddingTop: spacing.xxl, paddingBottom: spacing.xxl },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xl,
  },
  adminSettings: { gap: spacing.xl },
  settingsHero: { position: "relative", overflow: "hidden", flexDirection: "row", alignItems: "center", gap: spacing.lg, padding: spacing.xl, borderRadius: 24, backgroundColor: colors.primary, minHeight: 190 },
  settingsHeroIcon: { width: 58, height: 58, alignItems: "center", justifyContent: "center", borderRadius: 19, backgroundColor: "rgba(255,255,255,0.14)" },
  settingsHeroCopy: { flex: 1, gap: spacing.xs },
  settingsHeroEyebrow: { color: colors.secondary, fontFamily: fontFamily.extrabold, fontSize: 10, letterSpacing: 1.6 },
  settingsHeroTitle: { color: colors.textOnPrimary, fontFamily: fontFamily.extrabold, fontSize: 25, lineHeight: 31 },
  settingsHeroBody: { maxWidth: 620, color: "#d4eef0", fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  settingsAccessBadge: { flexDirection: "row", alignItems: "center", gap: spacing.xs, alignSelf: "flex-start", paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, backgroundColor: "rgba(255,255,255,0.14)" },
  settingsAccessDot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.secondary },
  settingsAccessText: { color: colors.textOnPrimary, fontFamily: fontFamily.bold, fontSize: 12 },
  settingsSectionHeading: { gap: 3, marginTop: spacing.sm },
  settingsSectionTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 20 },
  settingsSectionCaption: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13 },
  settingsShortcutGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  settingsShortcut: { position: "relative", flexGrow: 1, flexBasis: 220, minHeight: 160, padding: spacing.lg, paddingRight: spacing.xl, borderWidth: 1, borderColor: colors.border, borderRadius: 18, backgroundColor: colors.surface, gap: spacing.sm, elevation: 2 },
  settingsShortcutIcon: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 14, backgroundColor: colors.primarySoft },
  settingsShortcutTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 16 },
  settingsShortcutDetail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19 },
  settingsShortcutArrow: { position: "absolute", right: spacing.lg, top: spacing.lg + 12 },
  settingsInfoCard: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, borderRadius: 18, borderWidth: 1, borderColor: "#d9e8e8", backgroundColor: "#eef7f6" },
  settingsInfoIcon: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 14, backgroundColor: colors.surface },
  settingsInfoCopy: { flex: 1, gap: 3 },
  settingsInfoTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 15 },
  settingsInfoBody: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19 },
  headingText: { flex: 1 },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 9,
    letterSpacing: 1.2,
    marginBottom: spacing.xs,
  },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 30, lineHeight: 36, letterSpacing: -0.65 },
  titleDesktop: { fontSize: 36, lineHeight: 42 },
  subtitle: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 15, lineHeight: 22, marginTop: spacing.xs },
  iconButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.input,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  navLink: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
  },
  navActive: { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: "#d5eaec" },
  navText: {
    color: colors.textMuted,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  navTextActive: { color: colors.primary },
  navLinkSidebar: { minHeight: 48, width: "100%", paddingHorizontal: spacing.md, borderRadius: 13 },
  navTextSidebar: { flex: 1, color: "#c5dcde", fontFamily: fontFamily.semibold, fontSize: 15 },
  navTextSidebarActive: { color: "#ffffff", fontFamily: fontFamily.bold },
  navActiveSidebar: { backgroundColor: "#147986", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" },
  navBadge: { minWidth: 21, height: 21, alignItems: "center", justifyContent: "center", paddingHorizontal: 5, borderRadius: radius.pill, backgroundColor: colors.secondary },
  navBadgeSidebar: { backgroundColor: colors.secondary },
  navBadgeText: { color: colors.textOnSecondary, fontFamily: fontFamily.extrabold, fontSize: 11 },
  loader: { margin: spacing.xxxl },
  attentionCard: {
    position: "relative",
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minWidth: 0,
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: 12,
    minHeight: 156,
    backgroundColor: colors.primary,
  },
  attentionCardWide: { flex: 1 },
  featureRow: { gap: spacing.md, marginBottom: spacing.md },
  featureRowDesktop: { flexDirection: "row", alignItems: "stretch" },
  attentionDecoration: { position: "absolute", right: 24, top: 4, opacity: 0.11, transform: [{ rotate: "-16deg" }] },
  attentionText: { flex: 1, gap: spacing.xs, zIndex: 1 },
  priorityTag: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: "rgba(255,255,255,0.14)" },
  priorityDot: { width: 7, height: 7, borderRadius: radius.pill, backgroundColor: colors.secondary },
  attentionEyebrow: { color: colors.secondary, fontFamily: fontFamily.extrabold, fontSize: 10, letterSpacing: 1.2 },
  attentionTitle: { maxWidth: 390, color: colors.textOnPrimary, fontFamily: fontFamily.extrabold, fontSize: 21, lineHeight: 27 },
  attentionDescription: { maxWidth: 440, color: colors.textOnPrimary, opacity: 0.92, fontFamily: fontFamily.regular, fontSize: 15, lineHeight: 22 },
  attentionAction: { alignItems: "center", gap: spacing.xs, zIndex: 1 },
  attentionCountBubble: { width: 38, height: 38, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: colors.secondary, borderWidth: 2, borderColor: "rgba(255,255,255,0.2)" },
  attentionCount: { color: colors.textOnSecondary, fontFamily: fontFamily.extrabold, fontSize: 18, lineHeight: 21 },
  metricHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.md, marginBottom: spacing.md },
  groupLabel: { color: colors.textMuted, fontFamily: fontFamily.extrabold, fontSize: 10, letterSpacing: 1.2 },
  metricCaption: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 11 },
  metrics: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  metricsDesktop: { gap: spacing.md },
  metric: {
    minWidth: 116,
    flexGrow: 1,
    flexBasis: "42%",
    minHeight: 84,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.045,
    shadowRadius: 10,
    elevation: 1,
  },
  metricWide: { minWidth: 0, flexBasis: "22%" },
  metricYellow: { backgroundColor: "#e4f4f3", borderColor: "#b9dedd", borderLeftWidth: 4, borderLeftColor: colors.secondary },
  metricTop: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.md },
  metricCopy: { flex: 1, minWidth: 0, justifyContent: "center" },
  metricIcon: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 14, backgroundColor: colors.primarySoft },
  metricIconYellow: { backgroundColor: "#ffffff" },
  metricLabel: { color: colors.textMuted, fontFamily: fontFamily.semibold, fontSize: 13, marginTop: 1 },
  secondaryMetrics: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", paddingHorizontal: spacing.md, paddingVertical: spacing.sm, marginBottom: spacing.xxl, borderWidth: 1, borderColor: "#d7e8e6", borderRadius: 16, backgroundColor: "#edf6f5" },
  compactMetric: { flexBasis: "42%", minWidth: 136, flexGrow: 1, minHeight: 54, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, borderRightWidth: 1, borderRightColor: "#d4e5e3" },
  compactMetricWide: { minWidth: 0, flexBasis: "22%" },
  compactMetricLast: { borderRightWidth: 0 },
  compactMetricIcon: { width: 32, height: 32, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: colors.surface },
  compactMetricCopy: { flex: 1, minWidth: 0 },
  compactMetricValue: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 18, lineHeight: 21 },
  compactMetricLabel: { color: colors.textMuted, fontFamily: fontFamily.medium, fontSize: 12 },
  overviewColumns: { gap: spacing.md },
  overviewColumnsWide: { flexDirection: "row", alignItems: "flex-start", gap: spacing.xl },
  overviewColumn: { flex: 1, minWidth: 0 },
  activityChartCard: {
    minWidth: 0,
    minHeight: 198,
    justifyContent: "space-between",
    marginBottom: 0,
    padding: spacing.md,
    borderRadius: 12,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 1,
  },
  activityChartCardWide: { flex: 1 },
  activityChartHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.sm },
  activityChartTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 15 },
  activityChartCaption: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  activityChartTotal: { alignItems: "flex-end" },
  activityChartValue: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 24, lineHeight: 28 },
  activityBars: { height: 78, flexDirection: "row", alignItems: "flex-end", gap: spacing.sm, paddingTop: spacing.xs },
  activityBarColumn: { flex: 1, alignItems: "center", gap: spacing.xs },
  activityBarTrack: { width: 24, height: 56, alignItems: "center", justifyContent: "flex-end", overflow: "hidden", borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: "transparent" },
  activityBar: { width: "100%", borderRadius: radius.pill, backgroundColor: colors.primary },
  activityBarPeak: { backgroundColor: colors.secondary },
  activityBarLabel: { color: colors.textMuted, fontFamily: fontFamily.semibold, fontSize: 11 },
  activityChartFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.xs, paddingTop: spacing.xs, borderTopWidth: 1, borderColor: colors.border },
  chartLegend: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  chartLegendDot: { width: 7, height: 7, borderRadius: radius.pill, backgroundColor: colors.primary },
  metricValue: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 30,
    lineHeight: 34,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 16,
  },
  list: { gap: spacing.md },
  sitterGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  card: {
    gap: spacing.md,
    marginBottom: 0,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.055,
    shadowRadius: 14,
    elevation: 1,
  },
  panel: { gap: spacing.none, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, marginBottom: 0, borderRadius: 18, borderTopWidth: 3, borderTopColor: colors.primary },
  cardTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 16 },
  recordCard: { gap: spacing.md, padding: spacing.xl, marginBottom: 0, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 20 },
  recordHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.md },
  applicationRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  recordIdentity: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  reviewPanel: { gap: spacing.lg, marginTop: spacing.md, paddingTop: spacing.xl, borderTopWidth: 1, borderTopColor: colors.border },
  reviewPanelHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  reviewEyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 10, letterSpacing: 1.2 },
  reviewPanelTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 21, lineHeight: 27, marginTop: 3 },
  reviewSubmittedAt: { color: colors.textMuted, fontFamily: fontFamily.semibold, fontSize: 13 },
  reviewFacts: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  reviewFactsWide: { gap: spacing.md },
  reviewFact: { flexBasis: "46%", flexGrow: 1, minWidth: 148, minHeight: 76, justifyContent: "center", gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.md, borderWidth: 1, borderColor: "#dcebe9", borderRadius: 14, backgroundColor: "#f2f8f7" },
  reviewFactWide: { flexBasis: "22%", minWidth: 172 },
  reviewFactCompact: { minHeight: 66, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface },
  reviewFactLabel: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 11, letterSpacing: 0.5, textTransform: "uppercase" },
  reviewFactValue: { color: colors.text, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21 },
  reviewAbout: { gap: spacing.sm, padding: spacing.lg, borderRadius: 14, backgroundColor: colors.surfaceMuted },
  reviewSectionTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 16 },
  submittedDetailsCard: { overflow: "hidden", borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: "#f8fbfa" },
  submittedDetailsToggle: { minHeight: 76, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  submittedDetailsIcon: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 14, backgroundColor: colors.primarySoft },
  submittedDetailsCopy: { flex: 1, minWidth: 0, gap: 2 },
  submittedDetailsTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 16 },
  submittedDetailsContent: { gap: spacing.xl, paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  reviewDetailsSection: { gap: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  reviewNote: { gap: spacing.sm, padding: spacing.md, borderRadius: 12, backgroundColor: colors.surface },
  serviceReviewList: { gap: spacing.sm },
  serviceReviewRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 68, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.surface },
  serviceReviewIcon: { width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: 13, backgroundColor: colors.primarySoft },
  serviceReviewCopy: { flex: 1, minWidth: 0, gap: 2 },
  serviceReviewTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 15 },
  serviceReviewPrice: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 15 },
  availabilityGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  availabilityGridWide: { gap: spacing.md },
  availabilityRow: { flexBasis: "46%", flexGrow: 1, flexDirection: "row", alignItems: "center", gap: spacing.md, minWidth: 160, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.surface },
  availabilityDay: { minWidth: 43, color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 13 },
  availabilityHours: { flex: 1, color: colors.text, fontFamily: fontFamily.semibold, fontSize: 14 },
  directoryCard: { padding: spacing.md, gap: spacing.sm, marginBottom: 0, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 18 },
  sitterCardCompact: { width: "47%", minWidth: 390, flexGrow: 1, padding: spacing.lg, borderRadius: 20, borderTopWidth: 3, borderTopColor: colors.primary },
  sitterIntro: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.lg, padding: spacing.md, borderRadius: 16, backgroundColor: colors.primarySoft },
  sitterIntroIcon: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 14, backgroundColor: colors.surface },
  sitterIntroCopy: { flex: 1, gap: 2 },
  sitterIntroTitle: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 14 },
  sitterIntroText: { color: colors.textMuted, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 19 },
  sitterControls: { gap: spacing.sm, marginBottom: spacing.md },
  sitterControlsWide: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md },
  sitterSearch: { flex: 1, minWidth: 300, marginBottom: 0, backgroundColor: colors.surface },
  sitterFilters: { marginBottom: 0, gap: spacing.xs },
  resultCountInline: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 13, marginLeft: "auto" },
  businessBanner: { minHeight: 160, flexDirection: "row", alignItems: "center", gap: spacing.xl, marginBottom: spacing.lg, padding: spacing.xl, overflow: "hidden", borderRadius: 22, backgroundColor: "#00555f" },
  businessBannerStacked: { flexDirection: "column", alignItems: "flex-start", gap: spacing.md },
  businessBannerIcon: { width: 58, height: 58, alignItems: "center", justifyContent: "center", borderRadius: 19, backgroundColor: "rgba(248,232,122,0.16)", borderWidth: 1, borderColor: "rgba(248,232,122,0.28)" },
  businessBannerCopy: { flex: 1, minWidth: 220, gap: spacing.xs },
  businessBannerEyebrow: { color: colors.secondary, fontFamily: fontFamily.extrabold, fontSize: 10, letterSpacing: 1.2 },
  businessBannerTitle: { color: colors.textOnPrimary, fontFamily: fontFamily.extrabold, fontSize: 21, lineHeight: 27 },
  businessBannerText: { color: "#c7e3e4", fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 19 },
  businessBannerStats: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.lg, paddingVertical: spacing.sm, paddingHorizontal: spacing.lg, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.09)" },
  businessBannerStatsStacked: { width: "100%", justifyContent: "flex-start" },
  businessBannerStat: { minWidth: 68, alignItems: "center", gap: 2 },
  businessBannerValue: { color: colors.textOnPrimary, fontFamily: fontFamily.extrabold, fontSize: 24 },
  businessBannerLabel: { color: "#c7e3e4", fontFamily: fontFamily.semibold, fontSize: 11 },
  businessBannerDivider: { width: 1, height: 34, backgroundColor: "rgba(255,255,255,0.22)" },
  businessToolbar: { gap: spacing.md, marginBottom: spacing.xl },
  businessToolbarWide: { flexDirection: "row", alignItems: "center" },
  businessSearch: { flex: 1, marginBottom: 0 },
  businessResultsHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.md },
  businessResultsTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 18 },
  businessResultsCount: { color: colors.textMuted, fontFamily: fontFamily.semibold, fontSize: 13 },
  businessCard: { gap: spacing.md, padding: spacing.lg, borderRadius: 20, borderTopWidth: 3, borderTopColor: colors.secondary },
  businessCardCompact: { width: "47%", minWidth: 390, flexGrow: 1, minHeight: 220 },
  businessCardHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  businessIdentity: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: spacing.md },
  businessAvatar: { width: 46, height: 46, flexShrink: 0, alignItems: "center", justifyContent: "center", borderRadius: 16, backgroundColor: colors.primarySoft },
  businessAddress: { color: colors.textMuted, fontFamily: fontFamily.medium, fontSize: 12, marginTop: 3 },
  businessCardMeta: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  businessMetaDivider: { width: 1, height: 16, backgroundColor: colors.borderStrong },
  businessServiceCount: { color: colors.textMuted, fontFamily: fontFamily.semibold, fontSize: 12 },
  businessServices: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md },
  businessServiceItem: { flexDirection: "row", alignItems: "center", gap: spacing.xs, maxWidth: "48%", paddingVertical: spacing.xs },
  businessServiceName: { color: colors.text, fontFamily: fontFamily.semibold, fontSize: 12 },
  businessMoreServices: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 11 },
  accountBanner: { minHeight: 152, flexDirection: "row", alignItems: "center", gap: spacing.xl, marginBottom: spacing.lg, padding: spacing.xl, overflow: "hidden", borderRadius: 22, backgroundColor: "#00555f" },
  accountBannerStacked: { flexDirection: "column", alignItems: "flex-start", gap: spacing.md },
  accountBannerIcon: { width: 54, height: 54, alignItems: "center", justifyContent: "center", borderRadius: 18, backgroundColor: "rgba(248,232,122,0.16)", borderWidth: 1, borderColor: "rgba(248,232,122,0.28)" },
  accountBannerCopy: { flex: 1, minWidth: 220, gap: spacing.xs },
  accountBannerEyebrow: { color: colors.secondary, fontFamily: fontFamily.extrabold, fontSize: 10, letterSpacing: 1.2 },
  accountBannerTitle: { color: colors.textOnPrimary, fontFamily: fontFamily.extrabold, fontSize: 21, lineHeight: 27 },
  accountBannerText: { color: "#c7e3e4", fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 19 },
  accountBannerStats: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.md, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.09)" },
  accountBannerStatsStacked: { width: "100%", justifyContent: "space-around" },
  accountBannerStat: { minWidth: 58, alignItems: "center", gap: 2 },
  accountBannerValue: { color: colors.textOnPrimary, fontFamily: fontFamily.extrabold, fontSize: 22 },
  accountBannerLabel: { color: "#c7e3e4", fontFamily: fontFamily.semibold, fontSize: 10 },
  accountBannerDivider: { width: 1, height: 32, backgroundColor: "rgba(255,255,255,0.22)" },
  accountToolbar: { gap: spacing.sm, marginBottom: spacing.lg },
  accountToolbarWide: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md },
  accountSearch: { flex: 1, minWidth: 280, marginBottom: 0 },
  accountFilters: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  accountResultsHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.md },
  accountResultsTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 18 },
  accountResultsCount: { color: colors.textMuted, fontFamily: fontFamily.semibold, fontSize: 13 },
  accountGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  accountCard: { gap: spacing.md, padding: spacing.lg, borderRadius: 20, borderTopWidth: 3, borderTopColor: colors.primary },
  accountCardCompact: { width: "47%", minWidth: 390, flexGrow: 1, minHeight: 164 },
  accountCardHeading: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  accountRoleIcon: { width: 46, height: 46, flexShrink: 0, alignItems: "center", justifyContent: "center", borderRadius: 16, backgroundColor: colors.primarySoft },
  accountRoleIconWarning: { backgroundColor: colors.warningSoft },
  accountIdentity: { flex: 1, minWidth: 0, gap: 3 },
  accountRole: { color: colors.textMuted, fontFamily: fontFamily.medium, fontSize: 12 },
  accountFacts: { flexDirection: "row", gap: spacing.xl, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  accountFact: { flex: 1, minWidth: 0, gap: spacing.xs },
  accountFactLabel: { color: colors.textMuted, fontFamily: fontFamily.extrabold, fontSize: 9, letterSpacing: 0.9 },
  accountFactValue: { color: colors.text, fontFamily: fontFamily.semibold, fontSize: 13 },
  accountMigrationValue: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  accountFactWarning: { color: colors.warning },
  activityBanner: { minHeight: 144, flexDirection: "row", alignItems: "center", gap: spacing.xl, marginBottom: spacing.lg, padding: spacing.xl, overflow: "hidden", borderRadius: 22, backgroundColor: "#00555f" },
  activityBannerStacked: { flexDirection: "column", alignItems: "flex-start", gap: spacing.md },
  activityBannerIcon: { width: 52, height: 52, alignItems: "center", justifyContent: "center", borderRadius: 17, backgroundColor: "rgba(248,232,122,0.16)", borderWidth: 1, borderColor: "rgba(248,232,122,0.28)" },
  activityBannerCopy: { flex: 1, minWidth: 220, gap: spacing.xs },
  activityBannerEyebrow: { color: colors.secondary, fontFamily: fontFamily.extrabold, fontSize: 10, letterSpacing: 1.2 },
  activityBannerTitle: { color: colors.textOnPrimary, fontFamily: fontFamily.extrabold, fontSize: 21, lineHeight: 27 },
  activityBannerText: { color: "#c7e3e4", fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 19 },
  activityBannerCount: { minWidth: 116, alignItems: "center", justifyContent: "center", paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.09)" },
  activityBannerCountStacked: { width: "100%", alignItems: "flex-start" },
  activityBannerValue: { color: colors.textOnPrimary, fontFamily: fontFamily.extrabold, fontSize: 24 },
  activityBannerLabel: { color: "#c7e3e4", fontFamily: fontFamily.semibold, fontSize: 11 },
  activityToolbar: { gap: spacing.sm, marginBottom: spacing.lg },
  activityToolbarWide: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md },
  activitySearch: { flex: 1, minWidth: 280, marginBottom: 0 },
  activityFilters: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  activityResultsHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.md },
  activityResultsTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 18 },
  activityResultsCount: { color: colors.textMuted, fontFamily: fontFamily.semibold, fontSize: 13 },
  activityTimeline: { gap: spacing.sm },
  activityTimelineItem: { flexDirection: "row", alignItems: "stretch", gap: spacing.md },
  activityRail: { width: 38, alignItems: "center" },
  activityTimelineIcon: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 13, backgroundColor: colors.primarySoft },
  activityTimelineLine: { width: 2, flex: 1, marginTop: spacing.xs, backgroundColor: "#cfe5e4" },
  activityEvent: { flex: 1, minWidth: 0, gap: spacing.md, padding: spacing.lg, borderRadius: 18, borderLeftWidth: 3, borderLeftColor: colors.primary },
  activityEventHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  activityEventCopy: { flex: 1, minWidth: 0, gap: 3 },
  activityEventCategory: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 9, letterSpacing: 0.9, textTransform: "uppercase" },
  activityEventTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 16 },
  activityEventTime: { alignItems: "flex-end", gap: 2 },
  activityEventDate: { color: colors.text, fontFamily: fontFamily.semibold, fontSize: 12 },
  activityEventClock: { color: colors.textMuted, fontFamily: fontFamily.medium, fontSize: 11 },
  activityEventDetails: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  activityEventDetail: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  activityEventDetailText: { color: colors.textMuted, fontFamily: fontFamily.medium, fontSize: 12 },
  activityEventReason: { color: colors.text, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19, padding: spacing.md, borderRadius: 12, backgroundColor: colors.surfaceMuted },
  queueBanner: { minHeight: 148, flexDirection: "row", alignItems: "center", gap: spacing.xl, marginBottom: spacing.lg, padding: spacing.xl, overflow: "hidden", borderRadius: 22, backgroundColor: "#00555f" },
  queueBannerStacked: { flexDirection: "column", alignItems: "flex-start", gap: spacing.md },
  queueBannerIcon: { width: 52, height: 52, alignItems: "center", justifyContent: "center", borderRadius: 17, backgroundColor: "rgba(248,232,122,0.16)", borderWidth: 1, borderColor: "rgba(248,232,122,0.28)" },
  queueBannerCopy: { flex: 1, minWidth: 220, gap: spacing.xs },
  queueBannerEyebrow: { color: colors.secondary, fontFamily: fontFamily.extrabold, fontSize: 10, letterSpacing: 1.2 },
  queueBannerTitle: { color: colors.textOnPrimary, fontFamily: fontFamily.extrabold, fontSize: 21, lineHeight: 27 },
  queueBannerText: { color: "#c7e3e4", fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 19 },
  queueBannerStats: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.lg, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.09)" },
  queueBannerStatsStacked: { width: "100%", justifyContent: "space-around" },
  queueBannerStat: { minWidth: 68, alignItems: "center", gap: 2 },
  queueBannerValue: { color: colors.textOnPrimary, fontFamily: fontFamily.extrabold, fontSize: 22 },
  queueBannerLabel: { color: "#c7e3e4", fontFamily: fontFamily.semibold, fontSize: 10 },
  queueBannerDivider: { width: 1, height: 32, backgroundColor: "rgba(255,255,255,0.22)" },
  queueToolbar: { gap: spacing.sm, marginBottom: spacing.lg },
  queueToolbarWide: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md },
  queueSearch: { flex: 1, minWidth: 280, marginBottom: 0 },
  queueFilters: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  queueFilterTab: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  queueFilterCount: { minWidth: 19, color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 10, textAlign: "center" },
  queueResultsHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, marginBottom: spacing.md },
  queueResultsCopy: { flex: 1, gap: 3 },
  queueResultsTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 18 },
  queueResultsSubtitle: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 17 },
  queueResultsCount: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 13 },
  queueEmpty: { alignItems: "center", gap: spacing.sm, padding: spacing.xxxl, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  queueEmptyIcon: { width: 50, height: 50, alignItems: "center", justifyContent: "center", borderRadius: 17, backgroundColor: colors.successSoft },
  queueEmptyTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 17 },
  queueEmptyText: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13, textAlign: "center" },
  queueRecordCard: { borderLeftWidth: 4, borderLeftColor: colors.secondary, paddingVertical: spacing.md },
  queueApplicationRow: { minHeight: 72 },
  queueStep: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: colors.primarySoft },
  queueStepText: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11 },
  directoryHeading: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  directoryIdentity: { flex: 1, minWidth: 0, gap: 2 },
  accountTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  inlineCount: { color: colors.primary, fontFamily: fontFamily.semibold, fontSize: 12 },
  bookingCountRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingVertical: spacing.xs },
  sitterBookingCompact: { flexBasis: "100%", paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  statusFieldsRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  sitterStatusFieldsCompact: { gap: spacing.md, paddingTop: spacing.md },
  statusField: { minWidth: 105, flexGrow: 1, flexBasis: "16%", gap: 2 },
  sitterStatusFieldCompact: { flexBasis: "28%", minWidth: 120, flexGrow: 1 },
  statusFieldLabel: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 10, letterSpacing: 0.65, textTransform: "uppercase" },
  statusFieldValueRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  statusDot: { width: 7, height: 7, borderRadius: radius.pill, backgroundColor: colors.borderStrong },
  statusDotPositive: { backgroundColor: colors.success },
  statusDotCaution: { backgroundColor: "#d39a19" },
  statusDotNegative: { backgroundColor: colors.error },
  statusFieldValue: { color: colors.text, fontFamily: fontFamily.semibold, fontSize: 13 },
  statusFieldValuePositive: { color: colors.success },
  statusFieldValueCaution: { color: colors.warning },
  statusFieldValueNegative: { color: colors.error },
  activityDetailRow: { gap: spacing.sm, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, borderRadius: 18, backgroundColor: colors.surface, shadowColor: colors.text, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.045, shadowRadius: 12, elevation: 1 },
  avatar: { width: 40, height: 40, flexShrink: 0, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  avatarHighlight: { backgroundColor: colors.secondary },
  avatarText: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 13 },
  avatarTextHighlight: { color: colors.textOnSecondary },
  summaryRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, paddingVertical: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border },
  summaryCopy: { flex: 1, minWidth: 0, gap: spacing.xs },
  statusPill: { alignSelf: "flex-start", paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  statusPillPositive: { backgroundColor: colors.successSoft },
  statusPillCaution: { backgroundColor: colors.warningSoft },
  statusPillNegative: { backgroundColor: colors.errorSoft },
  statusPillText: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 11 },
  statusPillTextPositive: { color: colors.success },
  statusPillTextCaution: { color: colors.warning },
  statusPillTextNegative: { color: colors.error },
  statusPillsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  managementPanel: { gap: spacing.md, marginTop: spacing.xs, padding: spacing.md, borderRadius: radius.input, backgroundColor: colors.surfaceMuted, borderTopWidth: 2, borderTopColor: colors.secondary },
  activityRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  activityRowFlat: { borderBottomWidth: 0, paddingVertical: spacing.xs },
  activityIcon: { width: 36, height: 36, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft },
  activityCopy: { flex: 1, gap: spacing.xs },
  meta: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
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
    fontSize: 13,
    lineHeight: 19,
    marginBottom: spacing.md,
  },
  searchField: { minHeight: 50, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.md, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.surface },
  searchInput: { flex: 1, minHeight: 48, paddingVertical: spacing.sm, color: colors.text, fontFamily: fontFamily.regular, fontSize: 15 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
    padding: spacing.md,
    color: colors.text,
    fontFamily: fontFamily.regular,
    textAlignVertical: "top",
    backgroundColor: colors.surface,
  },
  reasonGroup: { gap: spacing.xs },
  reasonInput: { minHeight: 76 },
  fieldLabel: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  helperText: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 17 },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  resultCount: { color: colors.textMuted, fontFamily: fontFamily.medium, fontSize: 13, marginBottom: spacing.md },
  filterChip: {
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
    backgroundColor: "transparent",
  },
  filterChipSelected: {
    borderBottomColor: colors.primary,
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
    alignSelf: "flex-start",
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoft,
  },
  actionText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  actionPrimary: { backgroundColor: colors.primary, borderColor: colors.primary },
  actionDanger: { backgroundColor: colors.errorSoft, borderColor: colors.errorSoft },
  actionHighlight: { backgroundColor: colors.secondary, borderColor: colors.secondary },
  actionTextPrimary: { color: colors.textOnPrimary },
  actionTextDanger: { color: colors.error },
  actionTextHighlight: { color: colors.textOnSecondary },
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
