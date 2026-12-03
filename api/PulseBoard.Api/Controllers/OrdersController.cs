using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PulseBoard.Api.Dtos;
using PulseBoard.Api.Tenancy;
using PulseBoard.Data;
using PulseBoard.Data.Entities;

namespace PulseBoard.Api.Controllers;

/// <summary>
/// The orders table on the dashboard (paged) and changing an order's status.
/// As in DashboardController, the query filters scope everything to the tenant.
/// </summary>
[ApiController]
[Route("api/orders")]
[RequireTenant]
public class OrdersController(PulseBoardDbContext db) : ControllerBase
{
    private const int MaxPageSize = 100;

    // GET api/orders?page=2&pageSize=10&status=Pending&search=mumbai
    [HttpGet]
    public async Task<ActionResult<PagedResult<OrderDto>>> GetOrders(
        int page = 1,
        int pageSize = 20,
        OrderStatus? status = null, // "?status=Foo" → automatic 400 from [ApiController]
        string? search = null,
        CancellationToken ct = default)
    {
        // Clamp instead of rejecting: page=0 → 1, pageSize=5000 → 100.
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, MaxPageSize);

        // Build the query step by step. Nothing runs against the database
        // until CountAsync / ToListAsync.
        IQueryable<Order> query = db.Orders.AsNoTracking();

        if (status is { } wanted)
            query = query.Where(o => o.Status == wanted);

        // Search: a number finds that order id ("1042"); anything else matches
        // the region name ("mum" → Mumbai). Contains becomes LIKE '%mum%', and
        // the column's default collation makes it case-insensitive.
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = int.TryParse(term, out var orderId)
                ? query.Where(o => o.Id == orderId)
                : query.Where(o => o.Region.Name.Contains(term));
        }

        // Total BEFORE Skip/Take, so the UI can show "page 2 of 37".
        int totalCount = await query.CountAsync(ct);

        var items = await query
            // Newest first. Id breaks ties between orders with the same CreatedAt,
            // so a row can't appear on two pages or on none.
            .OrderByDescending(o => o.CreatedAt)
            .ThenByDescending(o => o.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(o => new OrderDto(
                o.Id,
                // SQL datetime2 has no time zone, so EF returns Kind = Unspecified
                // and the JSON would have no "Z". Marking it UTC adds the "Z", so
                // JavaScript doesn't read it as local time.
                DateTime.SpecifyKind(o.CreatedAt, DateTimeKind.Utc),
                o.Region.Name, // EF adds a JOIN to Regions
                o.Amount,
                o.Status))
            .ToListAsync(ct);

        return new PagedResult<OrderDto>(items, page, pageSize, totalCount);
    }

    // PATCH api/orders/42/status   body: { "status": "Shipped" }
    [HttpPatch("{id:int}/status")]
    public async Task<ActionResult<OrderDto>> UpdateStatus(int id, UpdateOrderStatusRequest request, CancellationToken ct)
    {
        // Status is nullable in the DTO so that a body of {} is caught here
        // instead of quietly becoming "Pending" (enum value 0).
        if (request.Status is not { } newStatus)
            return BadRequest(new ProblemDetails { Title = "'status' is required." });

        // No AsNoTracking: we're changing this entity, so EF must track it
        // to know what to UPDATE. Include loads Region for the response's RegionName.
        // The query filter applies here too, so another tenant's order is "not found".
        var order = await db.Orders
            .Include(o => o.Region)
            .FirstOrDefaultAsync(o => o.Id == id, ct);

        if (order is null)
            return NotFound();

        // Revenue rule: cancelled orders are not in DailySummaries.
        // Moving an order into or out of Cancelled must update its summary row,
        // or the KPIs and charts drift away from the real orders.
        bool wasCounted = order.Status != OrderStatus.Cancelled;
        bool willCount = newStatus != OrderStatus.Cancelled;

        order.Status = newStatus;

        if (wasCounted != willCount)
        {
            int delta = willCount ? 1 : -1; // +1 when un-cancelling, -1 when cancelling

            var date = DateOnly.FromDateTime(order.CreatedAt);
            var summary = await db.DailySummaries
                .FirstOrDefaultAsync(d => d.Date == date && d.RegionId == order.RegionId, ct);

            if (summary is null)
            {
                // Un-cancelling into a day/region that had no counted orders yet.
                summary = new DailySummary
                {
                    TenantId = order.TenantId,
                    Date = date,
                    RegionId = order.RegionId,
                };
                db.DailySummaries.Add(summary);
            }

            summary.OrderCount += delta;
            summary.Revenue += delta * order.Amount;
        }

        // One SaveChanges = one transaction: the order and its summary
        // change together, or neither does.
        await db.SaveChangesAsync(ct);

        return new OrderDto(
            order.Id,
            DateTime.SpecifyKind(order.CreatedAt, DateTimeKind.Utc),
            order.Region.Name,
            order.Amount,
            order.Status);
    }
}