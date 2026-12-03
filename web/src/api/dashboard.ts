import { useQuery } from "@tanstack/react-query"
import { useDashboardStore } from "@/stores/dashboardStore"
import { apiGet } from "./client"
import type { DailySalesDto, DashboardFilters, KpiDto, RegionSalesDto } from "./types"

/** Only the dates: the region chart has no region filter. */
export type DateRange = Pick<DashboardFilters, "from" | "to">

/**
 * Query keys in one place. The key is the cache's address:
 * same key → same cached data; a different key → a separate fetch.
 *
 * Every key starts with ["dashboard", tenantId], so two tenants can never
 * share a cache entry, and invalidateQueries({ queryKey: dashboardKeys.all(id) })
 * clears everything for one tenant.
 */
export const dashboardKeys = {
    all: (tenantId: string) => ["dashboard", tenantId] as const,
    kpis: (tenantId: string, filters: DashboardFilters) =>
        [...dashboardKeys.all(tenantId), "kpis", filters] as const,
    salesByDay: (tenantId: string, filters: DashboardFilters) =>
        [...dashboardKeys.all(tenantId), "sales-by-day", filters] as const,
    // No regionId: the endpoint ignores it. If it were in the key, picking a
    // region would refetch identical data and store it twice.
    salesByRegion: (tenantId: string, range: DateRange) =>
        [...dashboardKeys.all(tenantId), "sales-by-region", range] as const,
}

// Each hook reads tenantId ONCE and uses that same variable for the key and the
// header. Reading the store inside apiGet (getState()) would read it at fetch time
// instead, which during a tenant switch could be a different tenant from the key's.

/**
 * A placeholderData function: while a new filter loads, keep showing the previous
 * data (dimmed) instead of flashing skeletons. Like keepPreviousData, but only
 * within the same tenant: after a switch, Acme's numbers must not appear under
 * "Globex Foods", even dimmed. queryKey[1] is the tenantId in every dashboard key.
 */
function keepPreviousForTenant(tenantId: string) {
    return <T>(previousData: T | undefined, previousQuery: { queryKey: readonly unknown[] } | undefined) =>
        previousQuery?.queryKey[1] === tenantId ? previousData : undefined
}

export function useKpis(filters: DashboardFilters) {
    const tenantId = useDashboardStore((s) => s.tenantId)

    return useQuery({
        queryKey: dashboardKeys.kpis(tenantId, filters),
        // TanStack Query passes an AbortSignal; handing it to fetch cancels
        // the request if the component unmounts or the key changes.
        queryFn: ({ signal }) =>
            apiGet<KpiDto>("/api/dashboard/kpis", {
                tenantId,
                params: { from: filters.from, to: filters.to, regionId: filters.regionId },
                signal,
            }),
        placeholderData: keepPreviousForTenant(tenantId),
    })
}

export function useSalesByDay(filters: DashboardFilters) {
    const tenantId = useDashboardStore((s) => s.tenantId)

    return useQuery({
        queryKey: dashboardKeys.salesByDay(tenantId, filters),
        queryFn: ({ signal }) =>
            apiGet<DailySalesDto[]>("/api/dashboard/sales-by-day", {
                tenantId,
                params: { from: filters.from, to: filters.to, regionId: filters.regionId },
                signal,
            }),
        // The chart morphs from the old line to the new one instead of blanking.
        placeholderData: keepPreviousForTenant(tenantId),
    })
}

export function useSalesByRegion({ from, to }: DateRange) {
    const tenantId = useDashboardStore((s) => s.tenantId)
    // Rebuilt from from/to only: TypeScript lets a caller pass a whole filters
    // object here, and a stray regionId must not end up in the key.
    const range = { from, to }

    return useQuery({
        queryKey: dashboardKeys.salesByRegion(tenantId, range),
        queryFn: ({ signal }) =>
            apiGet<RegionSalesDto[]>("/api/dashboard/sales-by-region", {
                tenantId,
                params: range,
                signal,
            }),
        placeholderData: keepPreviousForTenant(tenantId),
    })
}
