using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using PulseBoard.Api.Dtos;
using PulseBoard.Api.Hubs;
using PulseBoard.Data;
using PulseBoard.Data.Entities;

namespace PulseBoard.Api.Simulation;

/// <summary>
/// Creates a random order for a random tenant every 3–5 seconds, saves it,
/// and pushes "orderCreated" to that tenant's SignalR group.
///
/// A stand-in for the separate gRPC worker in the full design: same job, but
/// running inside the API so there is one process to start.
/// Turn it off with "Simulator": { "Enabled": false } in appsettings.
/// </summary>
public sealed class OrderSimulator(
    IServiceScopeFactory scopeFactory,
    IHubContext<DashboardHub, IDashboardClient> hub,
    ILogger<OrderSimulator> logger) : BackgroundService
{
    // A hosted service is a singleton, but PulseBoardDbContext is scoped (one per
    // request). Injecting the DbContext here would fail at startup, so each order
    // gets its own scope, and with it a fresh DbContext, from scopeFactory.
    // IHubContext is a singleton, so it can be injected directly.

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await Task.Delay(Random.Shared.Next(3000, 5001), stoppingToken);
                await CreateOrderAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break; // the API is shutting down
            }
            catch (Exception ex)
            {
                // Since .NET 8 an exception that escapes ExecuteAsync stops the
                // whole host. One failed order (database restarting, say) must not.
                logger.LogError(ex, "Order simulator tick failed");
            }
        }
    }

    private async Task CreateOrderAsync(CancellationToken ct)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PulseBoardDbContext>();

        // Tenants and Regions have no query filter, so these work without a tenant.
        var tenantIds = await db.Tenants.AsNoTracking().Select(t => t.Id).ToListAsync(ct);
        var regions = await db.Regions.AsNoTracking().Select(r => new { r.Id, r.Name }).ToListAsync(ct);
        if (tenantIds.Count == 0 || regions.Count == 0)
            return; // database not seeded yet

        var tenantId = tenantIds[Random.Shared.Next(tenantIds.Count)];
        var region = regions[Random.Shared.Next(regions.Count)];

        var order = new Order
        {
            TenantId = tenantId,
            RegionId = region.Id,
            Amount = Math.Round((decimal)(100 + Random.Shared.NextDouble() * 4900), 2), // as in DbSeeder
            Status = OrderStatus.Pending, // new orders start as pending
            CreatedAt = DateTime.UtcNow,
        };
        db.Orders.Add(order);

        // Keep DailySummaries in step with Orders (Pending counts: only
        // Cancelled is left out of revenue).
        //
        // IgnoreQueryFilters is required here. There is no HTTP request, so
        // ITenantProvider.TenantId is null and the tenant filter would match no
        // rows: the lookup would always return null, and the second order of the
        // day would insert a duplicate key. The tenant is checked explicitly instead.
        // (Inserts are not affected: query filters only apply to queries.)
        var date = DateOnly.FromDateTime(order.CreatedAt);
        var summary = await db.DailySummaries
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(d => d.TenantId == tenantId && d.Date == date && d.RegionId == region.Id, ct);

        if (summary is null)
        {
            summary = new DailySummary { TenantId = tenantId, Date = date, RegionId = region.Id };
            db.DailySummaries.Add(summary);
        }

        summary.OrderCount += 1;
        summary.Revenue += order.Amount;

        // One transaction for the order and its summary. order.Id is set after this.
        await db.SaveChangesAsync(ct);

        // Announce only what was saved. CreatedAt came from DateTime.UtcNow, so
        // its Kind is Utc and the JSON ends in "Z".
        await hub.Clients.Group(DashboardHub.GroupFor(tenantId)).OrderCreated(new OrderCreatedEvent(
            order.Id, region.Id, region.Name, order.Amount, order.Status, order.CreatedAt));

        logger.LogInformation("Created order {OrderId} ({Amount}) for tenant {TenantId} in {Region}",
            order.Id, order.Amount, tenantId, region.Name);
    }
}
