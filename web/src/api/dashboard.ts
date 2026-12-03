import { useQuery } from "@tanstack/react-query"
import { apiGet, TENANT_ID } from "./client"
import type { DashboardFilters, KpiDto } from "./types"

/**
 * Query keys in one place. The key is the cache's address:
 * same key → same cached data; a different key → a separate fetch.
 *
 * The tenant is part of the key now, so on Day 2, when it comes from Zustand,
 * switching tenants changes the key and can never show the old tenant's numbers.
 */
export const dashboardKeys = {
    all: ["dashboard", TENANT_ID] as const,
    kpis: (filters: DashboardFilters) => [...dashboardKeys.all, "kpis", filters] as const,
}

export function useKpis(filters: DashboardFilters = {}) {
    return useQuery({
        // The whole filters object is in the key, so a different region or
        // date range is a different cache entry (and a separate fetch).
        queryKey: dashboardKeys.kpis(filters),
        // TanStack Query passes an AbortSignal; handing it to fetch cancels
        // the request if the component unmounts or the key changes.
        queryFn: ({ signal }) =>
            apiGet<KpiDto>(
                "/api/dashboard/kpis",
                { from: filters.from, to: filters.to, regionId: filters.regionId },
                signal,
            ),
    })
}