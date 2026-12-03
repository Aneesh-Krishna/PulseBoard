import preview from "../../../.storybook/preview"
import { fn } from "storybook/test"
import { KpiCardsView } from "./KpiCardsView"

/**
 * One story per state of the KPI tiles. KpiCardsView only takes props,
 * so no API, QueryClient or store is needed here.
 */
const meta = preview.meta({
    title: "Dashboard/KPI cards",
    component: KpiCardsView,
    tags: ["autodocs"], // a generated docs page with the props table
    // fn() records each call in the Actions panel, so clicking Retry shows up there.
    args: { onRetry: fn() },
})

export const Normal = meta.story({
    args: {
        data: { totalRevenue: 4_512_340, orderCount: 1_684, averageOrderValue: 2679.5, pendingOrders: 163 },
    },
})

/** The first fetch hasn't returned yet. */
export const Loading = meta.story({
    args: { data: undefined },
})

// Not "Error": that would hide JavaScript's built-in Error in this file.
// `name` sets the label shown in the sidebar.
export const ErrorState = meta.story({
    name: "Error",
    args: { data: undefined, errorMessage: "Failed to fetch" },
})

/** Retry clicked: the button is disabled until the request settles. */
export const Retrying = meta.story({
    args: { ...ErrorState.input.args, isRetrying: true },
})

/** A filter changed: the previous numbers stay visible, dimmed, until the new ones arrive. */
export const Refreshing = meta.story({
    args: { ...Normal.input.args, isStale: true },
})

/** A range with no sales: zeros, and no division by zero in the average. */
export const Empty = meta.story({
    args: { data: { totalRevenue: 0, orderCount: 0, averageOrderValue: 0, pendingOrders: 0 } },
})
