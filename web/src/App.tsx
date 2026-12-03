import { lazy, Suspense } from "react"
import { AppShell } from "@/components/layout/AppShell"
import { LiveBadge } from "@/components/layout/LiveBadge"
import { ChartFallback } from "@/components/dashboard/ChartFallback"
import { FilterBar } from "@/components/dashboard/FilterBar"
import { KpiCards } from "@/components/dashboard/KpiCards"
import { OrdersTable } from "@/components/orders/OrdersTable"
import { useLiveOrders } from "@/hooks/useLiveOrders"
import { useDashboardStore } from "@/stores/dashboardStore"

// The charts are loaded on demand: ECharts is most of the bundle, and the KPIs
// and table don't need it. Vite puts each import() in a separate chunk that is
// downloaded when React first renders the component.
// lazy() wants a module with a default export; these are named exports, so map them.
const RevenueByDayChart = lazy(() =>
  import("@/components/dashboard/RevenueByDayChart").then((m) => ({ default: m.RevenueByDayChart })),
)
const RevenueByRegionChart = lazy(() =>
  import("@/components/dashboard/RevenueByRegionChart").then((m) => ({ default: m.RevenueByRegionChart })),
)

/**
 * The dashboard grid. Mobile first: everything is one column, and the
 * lg: classes (1024px and up) put the two charts side by side.
 *
 *   FilterBar
 *   KPI cards                (1 → 2 → 4 columns, inside KpiCards)
 *   [ line chart (2/3) ][ bar chart (1/3) ]
 *   Orders table             (full width)
 */
export default function App() {
  const rangeDays = useDashboardStore((s) => s.rangeDays)
  const tenantId = useDashboardStore((s) => s.tenantId)
  // The one SignalR connection for the app: new orders go straight into the cache.
  const live = useLiveOrders()

  return (
    <AppShell title="Dashboard" actions={<LiveBadge status={live} />}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">Overview</h2>
            <p className="text-sm text-muted-foreground">Last {rangeDays} days</p>
          </div>
          <FilterBar />
        </div>

        <KpiCards />

        <div className="grid gap-4 lg:grid-cols-3">
          {/* One Suspense per chart, so each shows as soon as its own chunk arrives.
              The fallback has the chart's footprint, including lg:col-span-2, which
              is set inside RevenueByDayChart; otherwise the grid would jump. */}
          <Suspense fallback={<ChartFallback className="lg:col-span-2" />}>
            <RevenueByDayChart />
          </Suspense>
          <Suspense fallback={<ChartFallback />}>
            <RevenueByRegionChart />
          </Suspense>
        </div>

        {/* key: a new tenant mounts a fresh table, resetting its page, filter and search. */}
        <OrdersTable key={tenantId} />
      </div>
    </AppShell>
  )
}
