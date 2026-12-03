import type { LucideIcon } from "lucide-react"
import { Clock, IndianRupee, Receipt, ShoppingCart, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCurrency, formatInteger } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { KpiDto } from "@/api/types"

interface Tile {
    key: keyof KpiDto // a typo such as "totalRevenu" is a compile error
    label: string
    icon: LucideIcon
    format: (n: number) => string
}

const tiles: Tile[] = [
    { key: "totalRevenue", label: "Total revenue", icon: IndianRupee, format: formatCurrency },
    { key: "orderCount", label: "Orders", icon: ShoppingCart, format: formatInteger },
    { key: "averageOrderValue", label: "Average order value", icon: Receipt, format: formatCurrency },
    { key: "pendingOrders", label: "Pending orders", icon: Clock, format: formatInteger },
]

export interface KpiCardsViewProps {
    /** undefined while the first fetch is running: skeletons. */
    data?: KpiDto
    /** Set when loading failed: an error card with a Retry button replaces the tiles. */
    errorMessage?: string
    onRetry?: () => void
    /** True while a retry is running: the button is disabled. */
    isRetrying?: boolean
    /** True when `data` is the previous filter's numbers (placeholderData): dimmed. */
    isStale?: boolean
}

/**
 * The four KPI tiles, drawn only from props: no hooks, no fetching.
 * KpiCards (the container) supplies the props from useKpis; the stories in
 * KpiCardsView.stories.tsx supply them by hand, one story per state.
 */
export function KpiCardsView({ data, errorMessage, onRetry, isRetrying = false, isStale = false }: KpiCardsViewProps) {
    // 1. Error: the API is down, CORS blocked it, or apiGet threw on a non-2xx status.
    if (errorMessage !== undefined) {
        return (
            <Card>
                <CardContent className="flex items-center gap-3">
                    <TriangleAlert className="size-5 shrink-0 text-destructive" />
                    <span className="flex-1">Could not load KPIs: {errorMessage}</span>
                    {onRetry && (
                        <Button variant="outline" size="sm" onClick={onRetry} disabled={isRetrying}>
                            {isRetrying ? "Retrying…" : "Retry"}
                        </Button>
                    )}
                </CardContent>
            </Card>
        )
    }

    return (
        // Dimmed while the numbers are the previous filter's.
        <div
            className={cn("grid gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-4", isStale && "opacity-50")}
            aria-busy={isStale}
        >
            {tiles.map(({ key, label, icon: Icon, format }) => (
                <Card key={key}>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
                        <Icon className="size-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        {/* 2. Loading: no data yet. 3. Success: data[key] is a number. */}
                        {data === undefined ? (
                            <Skeleton className="h-8 w-28" />
                        ) : (
                            <span className="text-2xl font-semibold tabular-nums">{format(data[key])}</span>
                        )}
                    </CardContent>
                </Card>
            ))}
        </div>
    )
}
