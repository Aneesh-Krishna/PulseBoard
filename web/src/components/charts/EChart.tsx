import { useEffect, useRef } from "react"
// "echarts/core" + explicit registration instead of `import * as echarts from "echarts"`.
// The full package registers every chart type and component (about 1 MB). Here
// the bundle gets only what use([...]) lists. Add to the list when you need more,
// e.g. PieChart, LegendComponent.
// `use` is renamed: it's ECharts' registration function, but the linter takes
// anything called `use(...)` for React's `use` hook and reports a rules-of-hooks error.
import { init, use as registerEChartsParts, type ComposeOption, type ECharts } from "echarts/core"
import { BarChart, LineChart, type BarSeriesOption, type LineSeriesOption } from "echarts/charts"
import {
    GridComponent,
    TooltipComponent,
    type GridComponentOption,
    type TooltipComponentOption,
} from "echarts/components"
import { CanvasRenderer } from "echarts/renderers"
import { cn } from "@/lib/utils"

registerEChartsParts([LineChart, BarChart, GridComponent, TooltipComponent, CanvasRenderer])

/** The option type, limited to what is registered above, so a typo is a compile error. */
export type EChartOption = ComposeOption<
    LineSeriesOption | BarSeriesOption | GridComponentOption | TooltipComponentOption
>

interface EChartProps {
    option: EChartOption
    /** Needs a real height, e.g. "h-72". Without one the div is 0 px tall and nothing shows. */
    className?: string
    /** Read by screen readers; a canvas has no text of its own. */
    ariaLabel: string
}

/**
 * A thin React wrapper around one ECharts instance.
 *
 * ECharts is not React: it draws on a <canvas> it owns. So React's job is only
 * to create the instance once, hand it new options, and destroy it on unmount.
 */
export function EChart({ option, className, ariaLabel }: EChartProps) {
    const containerRef = useRef<HTMLDivElement>(null)
    // A ref, not state: changing it must not re-render, and effect 2 needs to reach it.
    const chartRef = useRef<ECharts | null>(null)

    // Effect 1 (mount/unmount): create the chart and keep it sized to its box.
    useEffect(() => {
        const el = containerRef.current
        if (!el) return

        const chart = init(el)
        chartRef.current = chart

        // ResizeObserver, not window "resize": it also fires when the grid
        // changes columns or the sidebar appears, where the window size didn't change.
        const observer = new ResizeObserver(() => chart.resize())
        observer.observe(el)

        // StrictMode in development runs mount → cleanup → mount on purpose.
        // If this cleanup were missing, the second init() on the same div would
        // log "There is a chart instance already initialized on the dom".
        return () => {
            observer.disconnect()
            chart.dispose()
            chartRef.current = null
        }
    }, [])

    // Effect 2: new data or settings. Declared after effect 1, so on mount it
    // runs after the chart exists. ECharts merges the new option into the old
    // one and animates the change (the line morphs instead of redrawing).
    // It runs only when `option` is a new object, which is why the chart
    // components wrap their option in useMemo.
    useEffect(() => {
        chartRef.current?.setOption(option)
    }, [option])

    return <div ref={containerRef} role="img" aria-label={ariaLabel} className={cn("w-full", className)} />
}
