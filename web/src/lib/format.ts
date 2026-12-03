// Number and date formatters, shared by the KPI cards, charts and orders table.
//
// Each Intl formatter is created ONCE here, at module load. Creating one is
// relatively expensive, and a chart tooltip or a table with many rows would
// otherwise build a new one per value on every render.
//
// The seed data is Indian (en-IN, INR); the locale will come from the tenant
// (Tenant.DefaultLocale) when i18n is added later.

const LOCALE = "en-IN"

const currency = new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
})

// For axis ticks, where space is short: 1234567 → "₹12.3L" (en-IN uses lakh and crore).
const compactCurrency = new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency: "INR",
    notation: "compact",
    maximumFractionDigits: 1,
})

const integer = new Intl.NumberFormat(LOCALE)

// "3 Nov": the x-axis of the daily chart.
const shortDate = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", timeZone: "UTC" })

// "Tue, 3 Nov 2026": the daily chart's tooltip.
const longDate = new Intl.DateTimeFormat(LOCALE, { dateStyle: "medium", timeZone: "UTC" })

// "3 Nov 2026, 2:05 pm": order timestamps, shown in the viewer's own time zone.
const dateTime = new Intl.DateTimeFormat(LOCALE, { dateStyle: "medium", timeStyle: "short" })

export const formatCurrency = (n: number) => currency.format(n)
export const formatCompactCurrency = (n: number) => compactCurrency.format(n)
export const formatInteger = (n: number) => integer.format(n)

/**
 * For DateOnly strings such as "2026-11-03". `new Date("2026-11-03")` is
 * midnight UTC, so these formatters use timeZone: "UTC". Otherwise a viewer
 * west of UTC would see the previous day.
 */
export const formatShortDate = (isoDate: string) => shortDate.format(new Date(isoDate))
export const formatLongDate = (isoDate: string) => longDate.format(new Date(isoDate))

/** For DateTime strings that end in "Z", such as OrderDto.createdAt. */
export const formatDateTime = (isoDateTime: string) => dateTime.format(new Date(isoDateTime))
