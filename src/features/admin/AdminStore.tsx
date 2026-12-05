import type { PropsWithChildren } from "react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

import { apiRequest } from "@/lib/api";

export type Application = {
  id: string; applicant_id: string; intended_role: "pet_sitter" | "pet_business_owner";
  application_status: string; submitted_information: Record<string, unknown>;
  submitted_at: string | null; created_at: string; email: string | null;
  sitter_profile: { name?: string; description?: string; address?: string; listing?: { services?: { name: string }[] } } | null;
  provider_classification: string | null; business_name: string | null;
  business_description: string | null; business_address: string | null;
  business_services: { name: string }[] | null;
};
export type Provider = {
  id: string; active_role: "pet_sitter" | "pet_business_owner"; email: string | null;
  sitter_name: string | null; provider_classification: string | null;
  business_name: string | null; business_description: string | null;
  business_address: string | null; business_services: { name: string }[] | null;
  verification_status: string | null; partnership_status: string | null;
  operational_status: string | null; launch_eligible: boolean | null;
  application_status: string | null; publicly_eligible: boolean;
  booking_count: number; open_booking_count: number;
};
export type Account = {
  id: string; active_role: string | null; email: string | null;
  migration_resolution_required: boolean; operational_status: string | null;
};
export type Activity = {
  category: string; admin_id: string; target_id: string;
  action: string; reason: string | null; occurred_at: string;
};
export type Dashboard = {
  summary: { pending_applications: number; approved_providers: number;
    active_sitters: number; active_businesses: number; restricted_accounts: number;
    suspended_providers: number };
  applications: Application[]; providers: Provider[]; accounts: Account[]; activity: Activity[];
};
type AdminStoreValue = {
  dashboard: Dashboard | null; reviewQueue: string[]; loading: boolean; error: string | null;
  refresh: () => Promise<void>;
  review: (id: string, status: string, reason: string) => Promise<void>;
  changeStatus: (id: string, kind: string, value: string | boolean, reason: string) => Promise<void>;
};
const AdminContext = createContext<AdminStoreValue | null>(null);

export function AdminProvider({ children }: PropsWithChildren) {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [reviewQueue, setReviewQueue] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [next, queue] = await Promise.all([
        apiRequest<Dashboard>("/v1/admin/dashboard"),
        apiRequest<{ applications: { id: string }[] }>("/v1/admin/notifications"),
      ]);
      setDashboard(next);
      setReviewQueue(queue.applications.map((item) => item.id));
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Admin data could not be loaded.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => { void refresh(); }, 0);
    return () => clearTimeout(timer);
  }, [refresh]);
  const review = useCallback(async (id: string, status: string, reason: string) => {
    await apiRequest(`/v1/admin/applications/${id}/review`, {
      method: "PUT", body: JSON.stringify({ status, reason: reason.trim() || undefined }),
    });
    await refresh();
  }, [refresh]);
  const changeStatus = useCallback(async (id: string, kind: string, value: string | boolean, reason: string) => {
    await apiRequest(`/v1/admin/providers/${id}/status`, {
      method: "PUT", body: JSON.stringify({ kind, value, reason: reason.trim() }),
    });
    await refresh();
  }, [refresh]);
  return <AdminContext.Provider value={{ dashboard, reviewQueue, loading, error, refresh, review, changeStatus }}>
    {children}
  </AdminContext.Provider>;
}

export function useAdmin() {
  const value = useContext(AdminContext);
  if (!value) throw new Error("AdminProvider is required.");
  return value;
}
