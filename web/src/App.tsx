import { AppShell } from "@/components/layout/AppShell"
import { KpiCards } from "@/components/dashboard/KpiCards"

export default function App() {
  return (
    <AppShell title="Dashboard">
      <div className="flex flex-col gap-6">
        <div>
          <h2 className="text-xl font-semibold">Overview</h2>
          <p className="text-sm text-muted-foreground">Last 30 days</p>
        </div>
        <KpiCards />
      </div>
    </AppShell>
  )
}