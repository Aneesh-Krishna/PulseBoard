import type { Query, QueryClient } from "@tanstack/react-query"
import { dashboardKeys } from "./dashboard"
import { orderKeys } from "./orders"
import type { DashboardFilters, KpiDto, OrderCreatedEvent, OrderDto, OrderListParams, PagedResult } from "./types"

/** A pushed order and when it arrived (Date.now()), stamped by useLiveOrders. */
export interface ReceivedOrder {
    order: OrderCreatedEvent
    receivedAt: number
}

/**
 * Writes a batch of live orders into the TanStack Query cache.
 * Called by useLiveOrders at most once every couple of seconds.
 *
 * Two strategies, on purpose:
 *  - Orders table and KPIs: PATCHED with setQueryData. No request; the numbers
 *    change at once. We have to repeat the server's rules (filters, revenue rule).
 *  - Charts: INVALIDATED. One refetch per batch, and the server stays the only
 *    place that knows how to aggregate.
 */
export function applyNewOrders(queryClient: QueryClient, tenantId: string, received: ReceivedOrder[]) {
    if (received.length === 0) return

    patchOrderLists(queryClient, tenantId, received.map((r) => r.order))
    patchKpis(queryClient, tenantId, received)

    // Only charts on screen refetch now; cached ones for other filters are
    // marked stale and refetch when they are shown again.
    void queryClient.invalidateQueries({ queryKey: [...dashboardKeys.all(tenantId), "sales-by-day"] })
    void queryClient.invalidateQueries({ queryKey: [...dashboardKeys.all(tenantId), "sales-by-region"] })
}

/** Puts new orders at the top of every cached first page they belong on. */
function patchOrderLists(queryClient: QueryClient, tenantId: string, orders: OrderCreatedEvent[]) {
    const allOrders = orderKeys.all(tenantId)

    // 1. Mark EVERY cached orders page stale, without refetching. On page 2 and
    //    later the rows have shifted down, so they must refetch when next shown.
    void queryClient.invalidateQueries({ queryKey: allOrders, refetchType: "none" })

    // Events arrive oldest first; the table is newest first.
    const newestFirst = orders.toReversed()

    // 2. Patch the first pages. setQueryData marks each patched page fresh again,
    //    so after this only the pages we couldn't patch stay stale.
    for (const query of queryClient.getQueryCache().findAll({ queryKey: allOrders })) {
        // orderKeys.list = ["orders", tenantId, "list", params]
        const params = query.queryKey[3] as OrderListParams
        // A search result or page 3 can't be patched without repeating the
        // server's search; the stale mark from step 1 covers those.
        if (params.page !== 1 || params.search) continue

        const matching = newestFirst.filter((o) => !params.status || o.status === params.status)
        if (matching.length === 0) continue

        queryClient.setQueryData<PagedResult<OrderDto>>(query.queryKey, (old) => {
            if (!old) return old // never loaded: returning undefined leaves the cache alone
            // A refetch may already have brought some of these in.
            const known = new Set(old.items.map((o) => o.id))
            const fresh = matching.filter((o) => !known.has(o.id))
            if (fresh.length === 0) return old
            // New objects, never old.items.unshift(...): React and TanStack Query
            // notice changes by comparing references.
            return {
                ...old,
                items: [...fresh, ...old.items].slice(0, old.pageSize),
                totalCount: old.totalCount + fresh.length,
            }
        })
    }
}

/** Adds new orders to every cached KPI result whose filters include them. */
function patchKpis(queryClient: QueryClient, tenantId: string, received: ReceivedOrder[]) {
    for (const query of queryClient.getQueryCache().findAll({ queryKey: [...dashboardKeys.all(tenantId), "kpis"] })) {
        // A fetch in flight may have read the database before these orders were
        // saved, and its result would overwrite the patch. Refetch instead: the
        // default cancelRefetch cancels that request and starts a new one.
        if (isFetching(query)) {
            void queryClient.invalidateQueries({ queryKey: query.queryKey, exact: true })
            continue
        }

        // dashboardKeys.kpis = ["dashboard", tenantId, "kpis", filters]
        const filters = query.queryKey[3] as DashboardFilters
        // Table rows can be de-duplicated by id; totals can't. So skip orders that
        // arrived BEFORE this entry's data was last written: a fetch that finished
        // after the order arrived (say, the user changed a filter meanwhile) already
        // counts it, and adding it again would count it twice. A patch also writes
        // the data, so the next batch only adds orders newer than this one.
        const updatedAt = query.state.dataUpdatedAt
        const counted = received
            .filter((r) => r.receivedAt > updatedAt)
            .map((r) => r.order)
            // The revenue rule, as in the API: cancelled orders are not counted.
            .filter((o) => o.status !== "Cancelled" && matchesFilters(o, filters))
        if (counted.length === 0) continue

        queryClient.setQueryData<KpiDto>(query.queryKey, (old) => {
            if (!old) return old
            const totalRevenue = old.totalRevenue + counted.reduce((sum, o) => sum + o.amount, 0)
            const orderCount = old.orderCount + counted.length
            return {
                totalRevenue,
                orderCount,
                // Same zero guard and 2-decimal rounding as DashboardController.
                averageOrderValue: orderCount === 0 ? 0 : Math.round((totalRevenue / orderCount) * 100) / 100,
                pendingOrders: old.pendingOrders + counted.filter((o) => o.status === "Pending").length,
            }
        })
    }
}

function isFetching(query: Query) {
    return query.state.fetchStatus === "fetching"
}

/** The API's rules for kpis: the UTC day within [from, to], and the region if one is picked. */
function matchesFilters(order: OrderCreatedEvent, { from, to, regionId }: DashboardFilters) {
    const day = order.createdAt.slice(0, 10) // "2026-12-03T10:15:00Z" → "2026-12-03"; ISO strings compare correctly
    return (
        (from === undefined || day >= from) &&
        (to === undefined || day <= to) &&
        (regionId === undefined || regionId === order.regionId)
    )
}
