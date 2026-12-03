using Microsoft.EntityFrameworkCore;
using PulseBoard.Data.Entities;

namespace PulseBoard.Data.Seeding;

/// <summary>
/// Fills an empty database with demo data: 2 tenants, 5 regions,
/// about 5,000 orders over the last 90 days, and their daily summaries.
///
/// Both methods are needed:
///   - Seed      is called by UseSeeding      (dotnet ef database update)
///   - SeedAsync is called by UseAsyncSeeding (Database.MigrateAsync at startup)
/// If only the async one exists, "dotnet ef database update" succeeds but seeds nothing.
///
/// Revenue rule (the KPI endpoint must use the same one):
///   Cancelled orders are excluded from both OrderCount and Revenue.
/// </summary>
public static class DbSeeder
{
    // ── Fixed tenant IDs ──────────────────────────────────────────────────
    // Public so the .http file, tests and the React tenant picker can use them.
    public static readonly Guid AcmeTenantId = Guid.Parse("11111111-1111-1111-1111-111111111111");
    public static readonly Guid GlobexTenantId = Guid.Parse("22222222-2222-2222-2222-222222222222");

    // ── Settings ──────────────────────────────────────────────────────────
    private const int RandomSeed = 42;  // same seed → same data on every rebuild
    private const int Days = 90;
    private const int MinOrdersPerDay = 18;  // rng.Next(18, 39) → 18..38, average 28
    private const int MaxOrdersPerDay = 38;  // 2 tenants × 90 days × 28 ≈ 5,000 orders

    // ── Public entry points ───────────────────────────────────────────────

    public static void Seed(DbContext ctx)
    {
        // Guard on Tenants (not filtered), never on Orders (filtered: at design
        // time the tenant is null, so Orders would always look empty).
        if (ctx.Set<Tenant>().Any())
            return;

        var regions = BuildRegions();
        ctx.Set<Tenant>().AddRange(BuildTenants());
        ctx.Set<Region>().AddRange(regions);
        ctx.SaveChanges(); // now each region.Id holds its real identity value

        var orders = BuildOrders(regions);
        ctx.Set<Order>().AddRange(orders);
        ctx.Set<DailySummary>().AddRange(BuildSummaries(orders));
        ctx.SaveChanges(); // one call; EF batches the inserts
    }

    public static async Task SeedAsync(DbContext ctx, CancellationToken ct = default)
    {
        if (await ctx.Set<Tenant>().AnyAsync(ct))
            return;

        var regions = BuildRegions();
        ctx.Set<Tenant>().AddRange(BuildTenants());
        ctx.Set<Region>().AddRange(regions);
        await ctx.SaveChangesAsync(ct);

        var orders = BuildOrders(regions);
        ctx.Set<Order>().AddRange(orders);
        ctx.Set<DailySummary>().AddRange(BuildSummaries(orders));
        await ctx.SaveChangesAsync(ct);
    }

    // ── Builders (pure C#, no database access) ────────────────────────────

    private static List<Tenant> BuildTenants() =>
    [
        new Tenant { Id = AcmeTenantId,   Name = "Acme Retail",  DefaultLocale = "en-IN" },
        new Tenant { Id = GlobexTenantId, Name = "Globex Foods", DefaultLocale = "kn-IN" },
    ];

    // No Ids: Region.Id is an identity column, and SQL Server rejects explicit values.
    private static List<Region> BuildRegions() =>
    [
        new Region { Name = "Bengaluru", Latitude = 12.9716, Longitude = 77.5946 },
        new Region { Name = "Mumbai",    Latitude = 19.0760, Longitude = 72.8777 },
        new Region { Name = "Delhi",     Latitude = 28.6139, Longitude = 77.2090 },
        new Region { Name = "Chennai",   Latitude = 13.0827, Longitude = 80.2707 },
        new Region { Name = "Hyderabad", Latitude = 17.3850, Longitude = 78.4867 },
    ];

    private static List<Order> BuildOrders(List<Region> regions)
    {
        var rng = new Random(RandomSeed);

        // Read "now" once, so the whole run uses the same reference point.
        // Orders go BACK from now, never forward: an order stamped later today
        // would sort above the live orders the simulator creates on Day 3.
        var now = DateTime.UtcNow; // Kind = Utc

        var orders = new List<Order>();

        foreach (var tenantId in new[] { AcmeTenantId, GlobexTenantId })
        {
            for (int day = 0; day < Days; day++)
            {
                int ordersToday = rng.Next(MinOrdersPerDay, MaxOrdersPerDay + 1);

                for (int i = 0; i < ordersToday; i++)
                {
                    // Pick from the list (not by Id), so the data stays the same
                    // even if identity values differ between databases.
                    var region = regions[rng.Next(regions.Count)];

                    orders.Add(new Order
                    {
                        // Id: identity column, so don't set it.
                        TenantId = tenantId,
                        RegionId = region.Id, // real value after the first SaveChanges
                        // "day" whole days back, then up to 24 h further back.
                        CreatedAt = now.AddDays(-day).AddMinutes(-rng.Next(1440)),
                        Amount = Math.Round((decimal)(100 + rng.NextDouble() * 4900), 2),
                        Status = PickStatus(rng),
                    });
                }
            }
        }

        return orders;
    }

    // Weighted pick: 70% Paid, 15% Shipped, 10% Pending, 5% Cancelled.
    private static OrderStatus PickStatus(Random rng) => rng.Next(100) switch
    {
        < 70 => OrderStatus.Paid,
        < 85 => OrderStatus.Shipped,
        < 95 => OrderStatus.Pending,
        _ => OrderStatus.Cancelled,
    };

    // Built from the in-memory list, not by querying the database.
    // Revenue rule: Cancelled orders are excluded from count and revenue.
    private static List<DailySummary> BuildSummaries(List<Order> orders) =>
        orders
            .Where(o => o.Status != OrderStatus.Cancelled)
            .GroupBy(o => new
            {
                o.TenantId,
                Date = DateOnly.FromDateTime(o.CreatedAt),
                o.RegionId,
            })
            .Select(g => new DailySummary
            {
                TenantId = g.Key.TenantId,
                Date = g.Key.Date,
                RegionId = g.Key.RegionId,
                OrderCount = g.Count(),
                Revenue = g.Sum(o => o.Amount),
            })
            .ToList();
}