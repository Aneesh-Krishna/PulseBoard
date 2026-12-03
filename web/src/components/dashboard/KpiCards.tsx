import { useDashboardFilters } from "@/stores/dashboardStore"
import { useKpis } from "@/api/dashboard"
import { KpiCardsView } from "./KpiCardsView"

/**
 * The container: gets the KPIs for the current filters and hands the query's
 * state to KpiCardsView, which only draws.
 *
 * The split exists for Storybook: a story can render KpiCardsView in any state
 * (loading, error, stale) by passing props, with no API and no QueryClient.
 */
export function KpiCards() {
    // from + to + regionId as one object (useShallow inside; see dashboardStore.ts).
    const filters = useDashboardFilters()
    const { data, error, refetch, isFetching, isPlaceholderData } = useKpis(filters)

    return (
        <KpiCardsView
            data={data}
            errorMessage={error?.message} // error is non-null exactly when isError
            onRetry={() => void refetch()}
            isRetrying={isFetching}
            isStale={isPlaceholderData}
        />
    )
}
