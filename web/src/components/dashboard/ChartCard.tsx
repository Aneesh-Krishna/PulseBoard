import type { ReactNode } from "react"
import { TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/**
 * The parts of a useQuery result this card needs. Any useQuery(...) result
 * fits this shape, so a chart passes its query straight in: query={salesQuery}.
 */
interface QueryState {
    isPending: boolean
    isError: boolean
    error: Error | null
    isFetching: boolean
    isPlaceholderData: boolean
    refetch: () => unknown
}

interface ChartCardProps {
    title: string
    description?: string
    query: QueryState
    /** True when the query succeeded but there is nothing to draw. */
    isEmpty?: boolean
    children: ReactNode
    className?: string
}

/**
 * The frame around each chart, with the same three states as KpiCards:
 * error (with Retry), first load (skeleton), and data (the chart, dimmed while
 * a new filter loads). The chart itself only has to handle "I have data".
 */
export function ChartCard({ title, description, query, isEmpty, children, className }: ChartCardProps) {
    return (
        <Card className={className}>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
                {description && <CardDescription>{description}</CardDescription>}
            </CardHeader>
            <CardContent>
                {query.isError ? (
                    <div className="flex h-72 flex-col items-center justify-center gap-3 text-center">
                        <TriangleAlert className="size-5 text-destructive" />
                        <span className="text-sm">Could not load this chart: {query.error?.message}</span>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => query.refetch()}
                            disabled={query.isFetching}
                        >
                            {query.isFetching ? "Retrying…" : "Retry"}
                        </Button>
                    </div>
                ) : query.isPending ? (
                    <Skeleton className="h-72 w-full" />
                ) : isEmpty ? (
                    <div className="flex h-72 items-center justify-center text-sm text-muted-foreground">
                        No sales in this range.
                    </div>
                ) : (
                    <div
                        className={cn("transition-opacity", query.isPlaceholderData && "opacity-50")}
                        aria-busy={query.isPlaceholderData}
                    >
                        {children}
                    </div>
                )}
            </CardContent>
        </Card>
    )
}
