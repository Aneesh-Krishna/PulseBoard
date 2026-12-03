import { useState } from "react"
import { ChevronLeft, ChevronRight, Search, TriangleAlert, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useOrders, useUpdateOrderStatus } from "@/api/orders"
import { ORDER_STATUSES, type OrderStatus } from "@/api/types"
import { useDebouncedValue } from "@/hooks/useDebouncedValue"
import { formatCurrency, formatDateTime, formatInteger } from "@/lib/format"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 10
const ALL_STATUSES = "all" // Radix Select can't use "" as a value (same trick as FilterBar)

// Finding the value in ORDER_STATUSES turns a plain string into an OrderStatus without a cast.
const toStatus = (value: string) => ORDER_STATUSES.find((s) => s === value)

/**
 * Paged list of orders with a status filter, search and an inline status change.
 *
 * page, status and search live in useState, NOT in Zustand: no other component
 * needs them. The store is for state several components share (tenant, dates, region).
 *
 * App.tsx renders this with key={tenantId}. A new key mounts a fresh component,
 * so switching tenant resets page/status/search to their defaults for free.
 */
export function OrdersTable() {
    const [page, setPage] = useState(1)
    const [status, setStatus] = useState<OrderStatus | undefined>(undefined)
    const [searchInput, setSearchInput] = useState("")
    const search = useDebouncedValue(searchInput.trim(), 300)

    // A new search must start at page 1 (page 4 of the old results may not exist).
    // "Adjusting state while rendering" (react.dev: You Might Not Need an Effect):
    // compare with the value from the last render and fix page right away.
    // A useEffect would first render once with the wrong page, and fetch it.
    const [lastSearch, setLastSearch] = useState(search)
    if (search !== lastSearch) {
        setLastSearch(search)
        setPage(1)
    }

    const orders = useOrders({ page, pageSize: PAGE_SIZE, status, search: search || undefined })
    const updateStatus = useUpdateOrderStatus()

    const data = orders.data
    const totalPages = data ? Math.max(1, Math.ceil(data.totalCount / data.pageSize)) : 1

    return (
        <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <CardTitle>Orders</CardTitle>
                    <CardDescription>
                        All dates and regions. Newest first.
                    </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Order id or region"
                            aria-label="Search orders"
                            className="w-48 pl-8"
                        />
                    </div>
                    <Select
                        value={status ?? ALL_STATUSES}
                        onValueChange={(value) => {
                            setStatus(toStatus(value)) // "all" isn't a status → undefined
                            setPage(1) // in the event handler, so it changes in the same render
                        }}
                    >
                        <SelectTrigger className="w-36" aria-label="Status filter">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={ALL_STATUSES}>All statuses</SelectItem>
                            {ORDER_STATUSES.map((s) => (
                                <SelectItem key={s} value={s}>
                                    {s}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </CardHeader>

            <CardContent className="flex flex-col gap-4">
                {/* The rollback already happened in onError; this tells the user why the row jumped back. */}
                {updateStatus.isError && (
                    <div
                        role="alert"
                        className="flex items-center gap-3 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm"
                    >
                        <TriangleAlert className="size-4 shrink-0 text-destructive" />
                        <span className="flex-1">
                            Couldn't change order #{updateStatus.variables?.id} to {updateStatus.variables?.status}:{" "}
                            {updateStatus.error.message}. The change was undone.
                        </span>
                        <Button variant="ghost" size="icon-sm" onClick={() => updateStatus.reset()} aria-label="Dismiss">
                            <X />
                        </Button>
                    </div>
                )}

                {orders.isError ? (
                    <div className="flex items-center gap-3">
                        <TriangleAlert className="size-5 shrink-0 text-destructive" />
                        <span className="flex-1">Could not load orders: {orders.error.message}</span>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => orders.refetch()}
                            disabled={orders.isFetching}
                        >
                            {orders.isFetching ? "Retrying…" : "Retry"}
                        </Button>
                    </div>
                ) : (
                    // Dimmed while showing the previous page (keepPreviousData) and the next one loads.
                    <Table
                        className={cn("transition-opacity", orders.isPlaceholderData && "opacity-50")}
                        aria-busy={orders.isFetching}
                    >
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-20">Order</TableHead>
                                <TableHead>Created</TableHead>
                                <TableHead>Region</TableHead>
                                <TableHead className="text-right">Amount</TableHead>
                                <TableHead className="w-40">Status</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {orders.isPending ? (
                                // First load only: placeholder rows the same size as real ones.
                                Array.from({ length: PAGE_SIZE }, (_, i) => (
                                    <TableRow key={i}>
                                        <TableCell colSpan={5}>
                                            <Skeleton className="h-8 w-full" />
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : orders.data.items.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                                        No orders match these filters.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                orders.data.items.map((order) => (
                                    <TableRow key={order.id}>
                                        <TableCell className="font-medium tabular-nums">#{order.id}</TableCell>
                                        <TableCell className="text-muted-foreground">
                                            {formatDateTime(order.createdAt)}
                                        </TableCell>
                                        <TableCell>{order.regionName}</TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {formatCurrency(order.amount)}
                                        </TableCell>
                                        <TableCell>
                                            {/* The value comes from the cache, so onMutate's
                                                setQueriesData changes it instantly. */}
                                            <Select
                                                value={order.status}
                                                onValueChange={(value) => {
                                                    const next = toStatus(value)
                                                    if (next && next !== order.status) {
                                                        updateStatus.mutate({ id: order.id, status: next })
                                                    }
                                                }}
                                            >
                                                <SelectTrigger
                                                    size="sm"
                                                    className="w-32"
                                                    aria-label={`Status of order ${order.id}`}
                                                >
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {ORDER_STATUSES.map((s) => (
                                                        <SelectItem key={s} value={s}>
                                                            {s}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                )}

                {/* Pagination. The server does the paging; we only send page and pageSize. */}
                <div className="flex items-center justify-between gap-4 text-sm">
                    <span className="text-muted-foreground">
                        {data ? `${formatInteger(data.totalCount)} orders · page ${page} of ${formatInteger(totalPages)}` : " "}
                    </span>
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            disabled={page === 1}
                        >
                            <ChevronLeft />
                            Previous
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setPage((p) => p + 1)}
                            // isPlaceholderData: the page we're showing is the old one, so
                            // totalPages may be out of date. Wait for the real page first.
                            disabled={orders.isPlaceholderData || page >= totalPages}
                        >
                            Next
                            <ChevronRight />
                        </Button>
                    </div>
                </div>
            </CardContent>
        </Card>
    )
}
