import type { LucideIcon } from "lucide-react"
import { Clock, IndianRupee, Receipt, ShoppingCart, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useKpis } from "@/api/dashboard"
import type { KpiDto } from "@/api/types"

// Created once, not on every render. The seed data is Indian (en-IN, INR);
// the locale will come from the tenant later.
const currency = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
})
const integer = new Intl.NumberFormat("en-IN")

interface Tile {
    key: keyof KpiDto // a typo such as "totalRevenu" is a compile error
    label: string
    icon: LucideIcon
    format: (n: number) => string
}

const tiles: Tile[] = [
    { key: "totalRevenue", label: "Total revenue", icon: IndianRupee, format: (n) => currency.format(n) },
    { key: "orderCount", label: "Orders", icon: ShoppingCart, format: (n) => integer.format(n) },
    { key: "averageOrderValue", label: "Average order value", icon: Receipt, format: (n) => currency.format(n) },
    { key: "pendingOrders", label: "Pending orders", icon: Clock, format: (n) => integer.format(n) },
]

export function KpiCards() {
    // No range passed → the API uses the last 30 days.
    const { data, isPending, isError, error, refetch, isFetching } = useKpis()

    // 1. Error: the API is down, CORS blocked it, or apiGet threw on a non-2xx status.
    if (isError) {
        return (
            <Card>
                <CardContent className="flex items-center gap-3">
                    <TriangleAlert className="size-5 shrink-0 text-destructive" />
                    <span className="flex-1">Could not load KPIs: {error.message}</span>
                    <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
                        {isFetching ? "Retrying…" : "Retry"}
                    </Button>
                </CardContent>
            </Card>
        )
    }

    return (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {tiles.map(({ key, label, icon: Icon, format }) => (
                <Card key={key}>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
                        <Icon className="size-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        {/* 2. Loading: the first fetch hasn't returned, so there is no data yet. */}
                        {isPending ? (
                            <Skeleton className="h-8 w-28" />
                        ) : (
                            // 3. Success: TypeScript now knows data is a KpiDto, so data[key] is a number.
                            <span className="text-2xl font-semibold tabular-nums">{format(data[key])}</span>
                        )}
                    </CardContent>
                </Card>
            ))}
        </div>
    )
}