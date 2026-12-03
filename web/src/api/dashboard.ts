import { useQuery } from "@tanstack/react-query"
import { apiGet, TENANT_ID } from "./client"
import type { DateRange, KpiDto } from "./types"

/**
 * Query keys in one place. The key is the cache's address:
 * same key → same cached data; a different key → a separate fetch.
 *
 * The tenant is part of the key now, so on Day 2, when it comes from Zustand,
 * switching tenants changes the key and can never show the old tenant's numbers.
 */
export const dashboardKeys = {
    all: ["dashboard", TENANT_ID] as const,
    kpis: (range: DateRange) => [...dashboardKeys.all, "kpis", range] as const,
}

export function useKpis(range: DateRange = {}) {
    return useQuery({
        queryKey: dashboardKeys.kpis(range),
        // TanStack Query passes an AbortSignal; handing it to fetch cancels
        // the request if the component unmounts or the key changes.
        queryFn: ({ signal }) =>
            apiGet<KpiDto>("/api/dashboard/kpis", { from: range.from, to: range.to }, signal),
    })
}