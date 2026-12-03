import { useMemo } from "react"
import { EChart, type EChartOption } from "@/components/charts/EChart"
import { categoryAxisLabel, categoryAxisLine, chartColors, currencyValueAxis } from "@/components/charts/chartTheme"
import { useSalesByDay } from "@/api/dashboard"
import { useRegions } from "@/api/regions"
import type { DailySalesDto } from "@/api/types"
import { formatCurrency, formatInteger, formatLongDate, formatShortDate } from "@/lib/format"
import { useDashboardFilters } from "@/stores/dashboardStore"
import { ChartCard } from "./ChartCard"

/**
 * Builds the ECharts option from the API rows. A plain function outside the
 * component: it depends only on its input, so it's easy to read and to test.
 */
function buildOption(rows: DailySalesDto[]): EChartOption {
    return {
        grid: { top: 16, right: 16, bottom: 8, left: 8 }, // ECharts 6 keeps axis labels inside by default
        tooltip: {
            trigger: "axis", // a vertical crosshair snaps to the nearest day
            axisPointer: { type: "line", lineStyle: { color: chartColors.axisLine } },
            // Look the row up by index, so the tooltip can show the order count too,
            // which the line itself doesn't draw.
            formatter: (params) => {
                const first = Array.isArray(params) ? params[0] : params
                const row = rows[first.dataIndex]
                return `<strong>${formatLongDate(row.date)}</strong><br/>
                        Revenue: ${formatCurrency(row.revenue)}<br/>
                        Orders: ${formatInteger(row.orderCount)}`
            },
        },
        xAxis: {
            type: "category",
            boundaryGap: false, // the line starts at the left edge, not half a slot in
            data: rows.map((r) => r.date),
            axisLabel: { ...categoryAxisLabel, formatter: (value: string) => formatShortDate(value) },
            axisLine: categoryAxisLine,
            axisTick: { show: false },
        },
        yAxis: currencyValueAxis,
        series: [
            {
                type: "line",
                name: "Revenue",
                data: rows.map((r) => r.revenue),
                color: chartColors.series,
                smooth: true,
                showSymbol: false, // 90 dots would be noise; the hovered day still gets one
                symbolSize: 8,
                itemStyle: { borderColor: "#ffffff", borderWidth: 2 }, // a ring around the hover dot
                lineStyle: { width: 2, cap: "round", join: "round" },
                areaStyle: { opacity: 0.1 }, // a light wash under the line
            },
        ],
    }
}

export function RevenueByDayChart() {
    const filters = useDashboardFilters() // from + to + regionId: all three change this chart
    const query = useSalesByDay(filters)
    const regions = useRegions() // already cached by FilterBar, so no extra request

    const rows = query.data

    // Memoised: a new option object makes EChart call setOption (effect 2).
    // TanStack Query keeps `rows` as the SAME array when a refetch returns
    // equal data (structural sharing), so the option is rebuilt only when
    // the data really changed, not on every re-render of this component.
    const option = useMemo(() => (rows ? buildOption(rows) : undefined), [rows])

    const regionName =
        filters.regionId === undefined
            ? "All regions"
            : (regions.data?.find((r) => r.id === filters.regionId)?.name ?? "One region")

    return (
        <ChartCard
            title="Revenue by day"
            description={`${regionName} · cancelled orders excluded`}
            query={query}
            isEmpty={rows?.length === 0}
            className="lg:col-span-2"
        >
            {option && <EChart option={option} className="h-72" ariaLabel="Line chart of revenue per day" />}
        </ChartCard>
    )
}
