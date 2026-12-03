import { useMemo } from "react"
import { EChart, type EChartOption } from "@/components/charts/EChart"
import { categoryAxisLabel, categoryAxisLine, chartColors, currencyValueAxis } from "@/components/charts/chartTheme"
import { useSalesByRegion } from "@/api/dashboard"
import type { RegionSalesDto } from "@/api/types"
import { formatCurrency, formatInteger } from "@/lib/format"
import { useDashboardStore } from "@/stores/dashboardStore"
import { ChartCard } from "./ChartCard"

function buildOption(rows: RegionSalesDto[]): EChartOption {
    return {
        grid: { top: 8, right: 16, bottom: 8, left: 8 },
        tooltip: {
            trigger: "axis",
            axisPointer: { type: "shadow" }, // highlights the whole band of the hovered bar
            formatter: (params) => {
                const first = Array.isArray(params) ? params[0] : params
                const row = rows[first.dataIndex]
                return `<strong>${row.regionName}</strong><br/>
                        Revenue: ${formatCurrency(row.revenue)}<br/>
                        Orders: ${formatInteger(row.orderCount)}`
            },
        },
        // Horizontal bars: the categories go on the y-axis, so long city names
        // stay readable on a narrow phone screen.
        xAxis: currencyValueAxis,
        yAxis: {
            type: "category",
            data: rows.map((r) => r.regionName),
            inverse: true, // the API sorts highest first; inverse puts row 0 at the TOP
            axisLabel: categoryAxisLabel,
            axisLine: categoryAxisLine,
            axisTick: { show: false },
        },
        series: [
            {
                type: "bar",
                name: "Revenue",
                data: rows.map((r) => r.revenue),
                color: chartColors.series,
                barMaxWidth: 24, // thin bars; the rest of each band stays empty
                // [top-left, top-right, bottom-right, bottom-left]: rounded at the
                // value end, square where the bar starts at zero.
                itemStyle: { borderRadius: [0, 4, 4, 0] },
            },
        ],
    }
}

export function RevenueByRegionChart() {
    // Only from and to: this chart compares regions, so the region filter
    // doesn't apply. Two separate selectors (no object, so no useShallow needed),
    // and picking a region doesn't even re-render this component.
    const from = useDashboardStore((s) => s.from)
    const to = useDashboardStore((s) => s.to)
    const query = useSalesByRegion({ from, to })

    const rows = query.data
    const option = useMemo(() => (rows ? buildOption(rows) : undefined), [rows])

    return (
        <ChartCard
            title="Revenue by region"
            description="All regions, whatever the region filter"
            query={query}
            isEmpty={rows?.length === 0}
        >
            {option && <EChart option={option} className="h-72" ariaLabel="Bar chart of revenue per region" />}
        </ChartCard>
    )
}
