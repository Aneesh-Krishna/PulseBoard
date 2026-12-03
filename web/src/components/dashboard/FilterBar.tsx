import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useRegions } from "@/api/regions"
import { RANGE_OPTIONS, useDashboardStore } from "@/stores/dashboardStore"

// Radix Select doesn't allow <SelectItem value="">, so "All regions" gets this
// placeholder value, and onValueChange turns it back into undefined.
const ALL_REGIONS = "all"

export function FilterBar() {
    const rangeDays = useDashboardStore((s) => s.rangeDays)
    const regionId = useDashboardStore((s) => s.regionId)
    const setRange = useDashboardStore((s) => s.setRange)
    const setRegion = useDashboardStore((s) => s.setRegion)

    const regions = useRegions()

    return (
        <div className="flex flex-wrap items-center gap-2">
            {/* Select values are always strings, so numbers go in with String() and come out with a lookup. */}
            <Select
                value={String(rangeDays)}
                onValueChange={(value) => {
                    // Finding the value in RANGE_OPTIONS gives a 7 | 30 | 90 without a cast.
                    const days = RANGE_OPTIONS.find((d) => String(d) === value)
                    if (days) setRange(days)
                }}
            >
                <SelectTrigger className="w-36" aria-label="Date range">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {RANGE_OPTIONS.map((days) => (
                        <SelectItem key={days} value={String(days)}>
                            Last {days} days
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>

            <Select
                value={regionId === undefined ? ALL_REGIONS : String(regionId)}
                onValueChange={(value) => setRegion(value === ALL_REGIONS ? undefined : Number(value))}
                disabled={!regions.data} // loading, or /api/regions failed
            >
                <SelectTrigger className="w-40" aria-label="Region">
                    <SelectValue placeholder={regions.isError ? "Regions unavailable" : "Loading…"} />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={ALL_REGIONS}>All regions</SelectItem>
                    {regions.data?.map((r) => (
                        <SelectItem key={r.id} value={String(r.id)}>
                            {r.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    )
}
