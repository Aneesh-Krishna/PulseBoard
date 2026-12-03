import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * Shown by <Suspense> while a chart's code (and ECharts) downloads.
 * The same size as ChartCard's loading state, so nothing moves when the chart arrives.
 */
export function ChartFallback({ className }: { className?: string }) {
    return (
        <Card className={className} aria-busy>
            <CardHeader>
                <Skeleton className="h-5 w-40" />
            </CardHeader>
            <CardContent>
                <Skeleton className="h-72 w-full" />
            </CardContent>
        </Card>
    )
}
