// Colours and shared pieces for every ECharts chart, in one place.
//
// Plain hex, not the shadcn CSS variables: ECharts draws on a canvas and also
// computes hover shades from these colours itself, so it needs values it can
// parse. (The shadcn --chart-* variables are oklch greys in this theme.)
//
// SERIES is slot 1 of a colour-blind-checked categorical palette. Both charts
// have one series, so one hue is enough; a second series would take the next
// slot (#f47230), never a random colour. Light theme only, like the rest of the app.
import { formatCompactCurrency } from "@/lib/format"

export const chartColors = {
    series: "#257de0",
    textSecondary: "#666666", // axis labels: text colour, never the series colour
    gridline: "#e7e7e7", // hairline, solid, recessive
    axisLine: "#c2c2c2", // the baseline
} as const

/** Value axis settings shared by both charts: compact rupees, quiet gridlines. */
export const currencyValueAxis = {
    type: "value",
    axisLabel: { color: chartColors.textSecondary, formatter: (v: number) => formatCompactCurrency(v) },
    splitLine: { lineStyle: { color: chartColors.gridline, width: 1, type: "solid" } },
} as const

export const categoryAxisLabel = { color: chartColors.textSecondary } as const
export const categoryAxisLine = { lineStyle: { color: chartColors.axisLine } } as const
