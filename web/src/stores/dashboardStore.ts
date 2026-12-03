import { create } from "zustand"
import { persist } from "zustand/middleware"
import { useShallow } from "zustand/react/shallow"
import type { DashboardFilters } from "@/api/types"
import { lastNDays } from "@/lib/dates"
import { DEFAULT_TENANT_ID } from "@/lib/tenants"

// One list drives both the type and the dropdown, so they can't disagree.
export const RANGE_OPTIONS = [7, 30, 90] as const
export type RangeDays = (typeof RANGE_OPTIONS)[number] // 7 | 30 | 90

interface DashboardState {
    tenantId: string
    rangeDays: RangeDays
    from: string // "yyyy-MM-dd": a string, not a Date, so it is safe in a query key
    to: string
    regionId: number | undefined // undefined = all regions
    setTenant: (id: string) => void
    setRange: (days: RangeDays) => void
    setRegion: (id: number | undefined) => void
}

/**
 * Read ONE value per call:  const regionId = useDashboardStore((s) => s.regionId)
 *
 * - useDashboardStore() with no selector re-renders on every store change.
 * - A selector that builds a new object, (s) => ({ from: s.from, to: s.to }),
 *   returns a "different" value every time. In Zustand v5 that loops until
 *   React throws "Maximum update depth exceeded". Wrap it in useShallow(...)
 *   (see KpiCards) or select each value separately.
 *
 * create<T>()(...): the extra () is how Zustand lets TypeScript infer the
 * middleware types. Don't remove it.
 */
export const useDashboardStore = create<DashboardState>()(
    persist(
        (set) => ({
            tenantId: DEFAULT_TENANT_ID,
            rangeDays: 30,
            ...lastNDays(30), // sets from and to
            regionId: undefined,

            setTenant: (id) => set({ tenantId: id }),
            // All three change in ONE set(), so no render ever sees
            // rangeDays = 7 with the 30-day from/to.
            setRange: (days) => set({ rangeDays: days, ...lastNDays(days) }),
            setRegion: (id) => set({ regionId: id }),
        }),
        {
            name: "pulseboard-dashboard", // localStorage key
            // Save only the tenant. Saved from/to dates would be stale
            // tomorrow, so the range always starts fresh on reload.
            partialize: (state) => ({ tenantId: state.tenantId }),
        },
    ),
)

/**
 * The three filter values the dashboard queries need, as one object.
 *
 * The selector builds a NEW object on every call, so useShallow is required:
 * it compares the fields (from, to, regionId) instead of the object's identity.
 * Without it, Zustand v5 throws "Maximum update depth exceeded".
 * Used by KpiCards and RevenueByDayChart, so the rule lives in one place.
 */
export function useDashboardFilters(): DashboardFilters {
    return useDashboardStore(useShallow((s) => ({ from: s.from, to: s.to, regionId: s.regionId })))
}
