import { useEffect, useState } from "react"
import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr"
import { useQueryClient } from "@tanstack/react-query"
import { dashboardKeys } from "@/api/dashboard"
import { applyNewOrders, type ReceivedOrder } from "@/api/live"
import { orderKeys } from "@/api/orders"
import type { OrderCreatedEvent } from "@/api/types"
import { API_URL } from "@/lib/config"
import { useDashboardStore } from "@/stores/dashboardStore"

export type LiveStatus = "connecting" | "live" | "reconnecting" | "offline"

/** How often buffered events are written into the cache. */
const FLUSH_INTERVAL_MS = 2000

/**
 * Keeps one SignalR connection open for the current tenant and writes the
 * orders it pushes into the query cache. Call it ONCE (App.tsx does).
 *
 * Switching tenant closes the old connection and opens a new one: tenantId is
 * in the effect's dependencies, and the hub puts each connection in the group
 * named by its ?tenantId=.
 */
export function useLiveOrders(): LiveStatus {
    const tenantId = useDashboardStore((s) => s.tenantId)
    const queryClient = useQueryClient()
    const [status, setStatus] = useState<LiveStatus>("connecting")

    useEffect(() => {
        // The "ignore" flag from react.dev. stop() is asynchronous, so the old
        // connection can still fire events or onclose after cleanup. Without this
        // check, a tenant switch would flash "Offline" and an Acme order arriving
        // during the switch could still be buffered.
        let disposed = false

        // Events wait here and are applied in batches: a burst of ten orders
        // becomes one cache update and one re-render, not ten.
        // Each is stamped with its arrival time; see patchKpis in api/live.ts for why.
        let pending: ReceivedOrder[] = []

        const connection = new HubConnectionBuilder()
            .withUrl(`${API_URL}/hubs/dashboard?tenantId=${encodeURIComponent(tenantId)}`)
            // Retries after 0, 2, 10 and 30 seconds, then gives up (onclose).
            .withAutomaticReconnect()
            .configureLogging(LogLevel.Warning)
            .build()

        // The server sends "OrderCreated"; the JS client ignores case.
        connection.on("orderCreated", (order: OrderCreatedEvent) => {
            if (!disposed) pending.push({ order, receivedAt: Date.now() })
        })

        connection.onreconnecting(() => {
            if (!disposed) setStatus("reconnecting")
        })
        connection.onreconnected(() => {
            if (disposed) return
            setStatus("live")
            // Orders created while we were disconnected were never delivered.
            // Refetch, so nothing stays missing.
            void queryClient.invalidateQueries({ queryKey: orderKeys.all(tenantId) })
            void queryClient.invalidateQueries({ queryKey: dashboardKeys.all(tenantId) })
        })
        connection.onclose(() => {
            if (!disposed) setStatus("offline")
        })

        const flushTimer = setInterval(() => {
            if (pending.length === 0) return
            const batch = pending
            pending = []
            applyNewOrders(queryClient, tenantId, batch)
        }, FLUSH_INTERVAL_MS)

        // Automatic reconnect only covers a connection that WAS started; a failed
        // first start (API not running) ends here, and a reload is needed.
        // In development StrictMode runs cleanup before the first start finishes,
        // which logs "stopped during negotiation" once. That is expected.
        connection
            .start()
            .then(() => {
                if (!disposed) setStatus("live")
            })
            .catch(() => {
                if (!disposed) setStatus("offline")
            })

        return () => {
            disposed = true
            clearInterval(flushTimer)
            void connection.stop()
        }
    }, [tenantId, queryClient])

    return status
}
