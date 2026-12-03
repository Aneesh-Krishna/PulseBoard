import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TENANTS } from "@/lib/tenants"
import { useDashboardStore } from "@/stores/dashboardStore"

export function TenantPicker() {
    // One selector per value: this component re-renders only when these change.
    const tenantId = useDashboardStore((s) => s.tenantId)
    const setTenant = useDashboardStore((s) => s.setTenant)

    return (
        <Select value={tenantId} onValueChange={setTenant}>
            <SelectTrigger className="w-44" aria-label="Tenant">
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {TENANTS.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                        {t.name}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    )
}
