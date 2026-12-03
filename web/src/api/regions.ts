import { useQuery } from "@tanstack/react-query"
import { apiGet } from "./client"
import type { RegionDto } from "./types"

// No tenantId in this key: regions are shared by every tenant,
// so one cache entry serves them all.
export const regionKeys = {
    all: ["regions"] as const,
}

export function useRegions() {
    return useQuery({
        queryKey: regionKeys.all,
        queryFn: ({ signal }) => apiGet<RegionDto[]>("/api/regions", { tenantId: null, signal }),
        staleTime: Infinity, // five cities that don't change while the app is open
    })
}
