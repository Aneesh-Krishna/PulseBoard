import { AppShell } from "@/components/layout/AppShell"
import { FilterBar } from "@/components/dashboard/FilterBar"
import { KpiCards } from "@/components/dashboard/KpiCards"
import { RevenueByDayChart } from "@/components/dashboard/RevenueByDayChart"
import { RevenueByRegionChart } from "@/components/dashboard/RevenueByRegionChart"
import { OrdersTable } from "@/components/orders/OrdersTable"
import { useDashboardStore } from "@/stores/dashboardStore"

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

  return (
    <AppShell title="Dashboard">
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
          <RevenueByDayChart /> {/* lg:col-span-2 is set inside it */}
          <RevenueByRegionChart />
        </div>

        {/* key: a new tenant mounts a fresh table, resetting its page, filter and search. */}
        <OrdersTable key={tenantId} />
      </div>
    </AppShell>
  )
}
