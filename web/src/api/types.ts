// TypeScript copies of the C# DTOs in api/PulseBoard.Api/Dtos/DashboardDtos.cs.
// ASP.NET Core sends JSON in camelCase, so TotalRevenue becomes totalRevenue.
//
// How C# types arrive in JSON:
//   decimal, int  → number
//   DateOnly      → string "2026-11-30"
//   DateTime      → string "2026-11-30T14:05:00Z" (ISO 8601)
//   enum          → string "Paid" (because of JsonStringEnumConverter in Program.cs)
// If you change a DTO in C#, change it here too.

// A union of string literals instead of a TS enum: "erasableSyntaxOnly" in
// tsconfig.app.json forbids enums, and a union already gives autocomplete.
// The array drives the dropdowns and the type is derived from it, so they can't
// disagree (the same pattern as RANGE_OPTIONS in dashboardStore.ts).
// Same order as the C# enum OrderStatus.
export const ORDER_STATUSES = ["Pending", "Paid", "Shipped", "Cancelled"] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export interface KpiDto {
    totalRevenue: number
    orderCount: number
    averageOrderValue: number
    pendingOrders: number
}

export interface DailySalesDto {
    date: string // DateOnly, "yyyy-MM-dd"
    revenue: number
    orderCount: number
}

export interface RegionSalesDto {
    regionId: number
    regionName: string
    revenue: number
    orderCount: number
}

export interface OrderDto {
    id: number
    createdAt: string // DateTime in UTC, ends in "Z"
    regionName: string
    amount: number
    status: OrderStatus
}

// Pushed by the SignalR hub as "orderCreated" (OrderCreatedEvent in C#).
// An OrderDto plus regionId, which the KPI patch needs for the region filter.
export interface OrderCreatedEvent extends OrderDto {
    regionId: number
}

// Body of PATCH /api/orders/{id}/status (UpdateOrderStatusRequest in C#).
export interface UpdateOrderStatusRequest {
    status: OrderStatus
}

// Query string of GET /api/orders. Note what is NOT here: no dates, no region.
// So the orders table never refetches when the dashboard filters change.
export interface OrderListParams {
    page: number
    pageSize: number
    status?: OrderStatus // undefined = every status
    search?: string // an order id ("1042") or part of a region name ("mum")
}

export interface PagedResult<T> {
    items: T[]
    page: number
    pageSize: number
    totalCount: number
}

// The query string shared by the dashboard endpoints. All optional:
// no dates → the API uses the last 30 days; no regionId → all regions.
export interface DashboardFilters {
    from?: string // "yyyy-MM-dd"
    to?: string
    regionId?: number // used by kpis and sales-by-day; sales-by-region ignores it
}

// GET /api/regions. Shared lookup data, the same for every tenant.
export interface RegionDto {
    id: number
    name: string
}
