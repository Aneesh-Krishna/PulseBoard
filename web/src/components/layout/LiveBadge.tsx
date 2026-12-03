import { Badge } from "@/components/ui/badge"
import type { LiveStatus } from "@/hooks/useLiveOrders"
import { cn } from "@/lib/utils"

const labels: Record<LiveStatus, string> = {
    connecting: "Connecting…",
    live: "Live",
    reconnecting: "Reconnecting…",
    offline: "Offline",
}

const dotColors: Record<LiveStatus, string> = {
    connecting: "bg-amber-500",
    live: "bg-emerald-500",
    reconnecting: "bg-amber-500 animate-pulse",
    offline: "bg-red-500",
}

/** Shows whether live order updates are arriving. */
export function LiveBadge({ status }: { status: LiveStatus }) {
    return (
        <Badge
            variant="outline"
            role="status"
            title={status === "offline" ? "Live updates stopped. Reload the page to reconnect." : undefined}
        >
            <span className={cn("size-2 rounded-full", dotColors[status])} aria-hidden />
            {labels[status]}
        </Badge>
    )
}
