import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useDashboardStore } from "@/stores/dashboardStore"
import { apiGet, apiPatch } from "./client"
import { dashboardKeys } from "./dashboard"
import type { OrderDto, OrderListParams, OrderStatus, PagedResult, UpdateOrderStatusRequest } from "./types"

/**
 * ["orders", tenantId] is the prefix of every orders key, so
 * { queryKey: orderKeys.all(tenantId) } matches ALL cached pages and filters
 * of one tenant at once. The mutation below relies on that.
 */
export const orderKeys = {
    all: (tenantId: string) => ["orders", tenantId] as const,
    list: (tenantId: string, params: OrderListParams) => [...orderKeys.all(tenantId), "list", params] as const,
}

export function useOrders(params: OrderListParams) {
    const tenantId = useDashboardStore((s) => s.tenantId)

    return useQuery({
        queryKey: orderKeys.list(tenantId, params),
        queryFn: ({ signal }) =>
            apiGet<PagedResult<OrderDto>>("/api/orders", {
                tenantId,
                // Listed one by one: an interface (OrderListParams) has no index
                // signature, so TypeScript won't accept it as QueryParams directly.
                params: {
                    page: params.page,
                    pageSize: params.pageSize,
                    status: params.status,
                    search: params.search,
                },
                signal,
            }),
        // Page 2 → page 3: keep showing page 2 (dimmed) until page 3 arrives,
        // instead of an empty table and a jumping layout.
        // No cross-tenant risk here, unlike useKpis: OrdersTable is remounted
        // when the tenant changes (key={tenantId} in App.tsx), and a new
        // component has no "previous data" to keep.
        placeholderData: keepPreviousData,
    })
}

// A name for this kind of mutation, so onSettled can ask
// "is another status change still running?" (see below).
const updateStatusKey = ["orders", "update-status"] as const

interface UpdateStatusVariables {
    id: number
    status: OrderStatus
}

/**
 * Changes an order's status with an OPTIMISTIC update:
 *
 *   click → onMutate: change the cached row immediately (the UI updates at once)
 *         → mutationFn: PATCH runs in the background
 *         → failed?   onError: put the saved snapshot back (rollback)
 *         → always:   onSettled: refetch, so the cache matches the server
 */
export function useUpdateOrderStatus() {
    const queryClient = useQueryClient()
    const tenantId = useDashboardStore((s) => s.tenantId)

    return useMutation({
        mutationKey: updateStatusKey,

        mutationFn: ({ id, status }: UpdateStatusVariables) =>
            apiPatch<OrderDto>(
                `/api/orders/${id}/status`,
                // satisfies: checked against the request type, but keeps its own literal type.
                { status } satisfies UpdateOrderStatusRequest,
                { tenantId },
            ),

        onMutate: async ({ id, status }) => {
            const ordersKey = orderKeys.all(tenantId)

            // 1. Stop any orders fetch that is in flight. If it finished after
            //    step 3, it would overwrite our optimistic change with old data.
            await queryClient.cancelQueries({ queryKey: ordersKey })

            // 2. Snapshot. getQueriesData (plural) returns [key, data] for EVERY
            //    cached orders query: page 1, page 2, the "Pending" filter, ...
            //    The order may appear in several of them.
            const previous = queryClient.getQueriesData<PagedResult<OrderDto>>({ queryKey: ordersKey })

            // 3. Patch every cached page. Immutably: new objects, never
            //    `order.status = status`. TanStack Query (and React) notice a change
            //    by comparing references, so mutating in place would not re-render.
            queryClient.setQueriesData<PagedResult<OrderDto>>({ queryKey: ordersKey }, (old) =>
                old
                    ? { ...old, items: old.items.map((o) => (o.id === id ? { ...o, status } : o)) }
                    : old,
            )

            // 4. Whatever onMutate returns is handed to onError and onSettled.
            return { previous }
        },

        // The third argument is what onMutate returned.
        onError: (_error, _variables, onMutateResult) => {
            // Rollback: write every snapshot back exactly as it was.
            onMutateResult?.previous.forEach(([key, data]) => queryClient.setQueryData(key, data))
        },

        // Runs after success AND after failure.
        onSettled: () => {
            // If the user changed three rows quickly, refetch only once, after the
            // last one. Refetching after the first would bring back server data
            // that doesn't include the other two changes yet, and the rows would
            // flicker back and forth. (isMutating still counts this mutation, hence 1.)
            if (queryClient.isMutating({ mutationKey: updateStatusKey }) > 1) return

            // Returning the promise keeps the mutation "pending" until the refetch
            // is done. Both caches are stale now:
            //  - orders: the row may no longer match the table's status filter
            //  - dashboard: "Pending orders" changed, and cancelling an order
            //    changes revenue (the API updates DailySummaries).
            return Promise.all([
                queryClient.invalidateQueries({ queryKey: orderKeys.all(tenantId) }),
                queryClient.invalidateQueries({ queryKey: dashboardKeys.all(tenantId) }),
            ])
        },
    })
}
