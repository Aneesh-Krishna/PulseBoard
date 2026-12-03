/** "yyyy-MM-dd" for the UTC day of `date`, the format the API's DateOnly expects. */
export function toIsoDate(date: Date): string {
    return date.toISOString().slice(0, 10)
}

/**
 * The last n days, today included.
 *
 * lastNDays(30) on 2026-12-03 → { from: "2026-11-04", to: "2026-12-03" },
 * the same range the API uses when from/to are left out (from = to − 29 days).
 * UTC on purpose: the API's default "today" is DateTime.UtcNow.
 */
export function lastNDays(n: number): { from: string; to: string } {
    const to = new Date()
    const from = new Date(to)
    from.setUTCDate(from.getUTCDate() - (n - 1)) // handles month and year boundaries
    return { from: toIsoDate(from), to: toIsoDate(to) }
}
