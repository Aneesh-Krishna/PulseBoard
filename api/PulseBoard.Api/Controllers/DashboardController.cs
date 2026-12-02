using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PulseBoard.Api.Dtos;
using PulseBoard.Api.Tenancy;
using PulseBoard.Data;
using PulseBoard.Data.Entities;

namespace PulseBoard.Api.Controllers;

/// <summary>
/// Read-only numbers for the dashboard: KPI tiles, the daily chart and the region chart.
///
/// There is no TenantId check in this file. The DbContext's query filters add
/// "WHERE TenantId = @tenant" to every query on Orders and DailySummaries.
/// </summary>
[ApiController]
[Route("api/dashboard")]
[RequireTenant] // 400 if the X-Tenant-Id header is missing or not a GUID
public class DashboardController(PulseBoardDbContext db) : ControllerBase
{
    // GET api/dashboard/kpis?from=2026-11-01&to=2026-11-30
    [HttpGet("kpis")]
    public async Task<ActionResult<KpiDto>> GetKpis(DateOnly? from, DateOnly? to, CancellationToken ct)
    {
        var (start, end) = ResolveRange(from, to);
        if (start > end)
            return InvalidRange();

        // Revenue and order count come from the pre-aggregated table.
        // Cancelled orders are already left out of it (the revenue rule).
        // GroupBy(_ => 1) puts every row in one group, so both sums
        // come back from a single SQL query.
        var totals = await db.DailySummaries.AsNoTracking()
            .Where(d => d.Date >= start && d.Date <= end)
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Revenue = g.Sum(d => d.Revenue),
                Orders = g.Sum(d => d.OrderCount),
            })
            .FirstOrDefaultAsync(ct); // null when the range has no rows

        // Summaries don't store status, so pending orders are counted on Orders.
        // Half-open range [startUtc, endUtc): endUtc is midnight AFTER the last day,
        // so every moment of the last day is included.
        // This WHERE matches the (TenantId, CreatedAt) index.
        var startUtc = start.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var endUtc = end.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);

        var pendingOrders = await db.Orders.AsNoTracking()
            .CountAsync(o => o.Status == OrderStatus.Pending
                          && o.CreatedAt >= startUtc
                          && o.CreatedAt < endUtc, ct);

        decimal revenue = totals?.Revenue ?? 0m;
        int orderCount = totals?.Orders ?? 0;

        // Done in C#, with a guard, so an empty range never divides by zero.
        decimal averageOrderValue = orderCount == 0 ? 0m : Math.Round(revenue / orderCount, 2);

        return new KpiDto(revenue, orderCount, averageOrderValue, pendingOrders);
    }

    // GET api/dashboard/sales-by-day?from=...&to=...
    [HttpGet("sales-by-day")]
    public async Task<ActionResult<List<DailySalesDto>>> GetSalesByDay(DateOnly? from, DateOnly? to, CancellationToken ct)
    {
        var (start, end) = ResolveRange(from, to);
        if (start > end)
            return InvalidRange();

        // One summary row per day per region → group by day to merge the regions.
        // Sort BEFORE Select: EF can't translate OrderBy on a property of a
        // positional record (DailySalesDto) that the query itself constructs.
        return await db.DailySummaries.AsNoTracking()
            .Where(d => d.Date >= start && d.Date <= end)
            .GroupBy(d => d.Date)
            .OrderBy(g => g.Key)
            .Select(g => new DailySalesDto(
                g.Key,
                g.Sum(d => d.Revenue),
                g.Sum(d => d.OrderCount)))
            .ToListAsync(ct);
    }

    // GET api/dashboard/sales-by-region?from=...&to=...
    [HttpGet("sales-by-region")]
    public async Task<ActionResult<List<RegionSalesDto>>> GetSalesByRegion(DateOnly? from, DateOnly? to, CancellationToken ct)
    {
        var (start, end) = ResolveRange(from, to);
        if (start > end)
            return InvalidRange();

        // d.Region.Name makes EF add a JOIN to Regions, so the name comes back in
        // the same query. Highest revenue first.
        return await db.DailySummaries.AsNoTracking()
            .Where(d => d.Date >= start && d.Date <= end)
            .GroupBy(d => new { d.RegionId, d.Region.Name })
            .OrderByDescending(g => g.Sum(d => d.Revenue))
            .Select(g => new RegionSalesDto(
                g.Key.RegionId,
                g.Key.Name,
                g.Sum(d => d.Revenue),
                g.Sum(d => d.OrderCount)))
            .ToListAsync(ct);
    }

    // ── Helpers ───────────────────────────────────────────────────────────

    /// <summary>
    /// Fills in missing query values: "to" defaults to today (UTC),
    /// "from" to 29 days before "to", so the default is the last 30 days.
    /// </summary>
    private static (DateOnly From, DateOnly To) ResolveRange(DateOnly? from, DateOnly? to)
    {
        var end = to ?? DateOnly.FromDateTime(DateTime.UtcNow);
        return (from ?? end.AddDays(-29), end);
    }

    private BadRequestObjectResult InvalidRange() =>
        BadRequest(new ProblemDetails { Title = "'from' must be on or before 'to'." });
}