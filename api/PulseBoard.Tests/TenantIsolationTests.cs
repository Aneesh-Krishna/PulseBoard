using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using PulseBoard.Data;
using PulseBoard.Data.Entities;
using PulseBoard.Data.Tenancy;

namespace PulseBoard.Tests;

/// <summary>
/// Proves the multi-tenancy rule: through PulseBoardDbContext, one tenant can
/// never read another tenant's orders or summaries, and no tenant reads nothing.
///
/// Runs against SQLite in memory, not SQL Server, so it needs no Docker and is
/// fast. What's under test is the EF Core query filter, which adds the same
/// WHERE clause whichever database runs the SQL.
///
/// xUnit creates a new instance of this class for every test, so each test
/// gets its own fresh database (constructor) and throws it away (Dispose).
/// </summary>
public sealed class TenantIsolationTests : IDisposable
{
    private static readonly Guid TenantA = Guid.Parse("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
    private static readonly Guid TenantB = Guid.Parse("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb");

    // An in-memory SQLite database lives only while its connection is open,
    // so one connection is kept open for the whole test and shared by every context.
    private readonly SqliteConnection _connection = new("DataSource=:memory:");

    private int _tenantBOrderId;

    public TenantIsolationTests()
    {
        _connection.Open();

        // Writes don't go through query filters, so a context with no tenant
        // can create the schema and insert rows for both tenants.
        using var db = CreateContext(tenantId: null);
        db.Database.EnsureCreated(); // schema from the model; migrations are SQL Server-only

        db.Tenants.AddRange(
            new Tenant { Id = TenantA, Name = "Tenant A" },
            new Tenant { Id = TenantB, Name = "Tenant B" });
        db.Regions.AddRange(
            new Region { Id = 1, Name = "Bengaluru" },
            new Region { Id = 2, Name = "Mumbai" });

        // 3 orders for A, 2 for B.
        var now = DateTime.UtcNow;
        db.Orders.AddRange(
            NewOrder(TenantA, regionId: 1, amount: 100m, now),
            NewOrder(TenantA, regionId: 2, amount: 200m, now),
            NewOrder(TenantA, regionId: 1, amount: 300m, now));
        var tenantBOrder = NewOrder(TenantB, regionId: 1, amount: 999m, now);
        db.Orders.AddRange(tenantBOrder, NewOrder(TenantB, regionId: 2, amount: 888m, now));

        var today = DateOnly.FromDateTime(now);
        db.DailySummaries.AddRange(
            new DailySummary { TenantId = TenantA, Date = today, RegionId = 1, OrderCount = 2, Revenue = 400m },
            new DailySummary { TenantId = TenantA, Date = today, RegionId = 2, OrderCount = 1, Revenue = 200m },
            new DailySummary { TenantId = TenantB, Date = today, RegionId = 1, OrderCount = 2, Revenue = 1887m });

        db.SaveChanges();
        _tenantBOrderId = tenantBOrder.Id; // identity value, known after SaveChanges
    }

    public void Dispose() => _connection.Dispose();

    // ── Orders ────────────────────────────────────────────────────────────

    [Fact]
    public void Orders_OnlyReturnTheCurrentTenantsRows()
    {
        using var db = CreateContext(TenantA);

        var orders = db.Orders.ToList();

        Assert.Equal(3, orders.Count);
        Assert.All(orders, o => Assert.Equal(TenantA, o.TenantId));
    }

    [Fact]
    public void Orders_AnotherTenantsOrderIsNotFoundById()
    {
        // The same lookup OrdersController.UpdateStatus does. Not found means
        // tenant A gets a 404 and can never change tenant B's order.
        using var db = CreateContext(TenantA);

        var order = db.Orders.FirstOrDefault(o => o.Id == _tenantBOrderId);

        Assert.Null(order);
    }

    // ── DailySummaries ────────────────────────────────────────────────────

    [Fact]
    public void DailySummaries_OnlyReturnTheCurrentTenantsRows()
    {
        using var db = CreateContext(TenantB);

        var summaries = db.DailySummaries.ToList();

        var only = Assert.Single(summaries);
        Assert.Equal(TenantB, only.TenantId);
    }

    // ── No tenant ─────────────────────────────────────────────────────────

    [Fact]
    public void NoTenant_SeesNoRowsAtAll()
    {
        // A missing or invalid X-Tenant-Id header gives a null tenant.
        // The safe default: an empty result, never everyone's data.
        using var db = CreateContext(tenantId: null);

        Assert.Empty(db.Orders.ToList());
        Assert.Empty(db.DailySummaries.ToList());
    }

    // ── The cached-model trap ─────────────────────────────────────────────

    [Fact]
    public void EachContextUsesItsOwnTenant_EvenThoughTheModelIsBuiltOnce()
    {
        // EF Core builds the model (including the filters) once and caches it.
        // If the filter had captured the tenant in a local variable, the first
        // context's tenant would be frozen into the model for every later one.
        // This test fails in exactly that case.
        using (var a = CreateContext(TenantA))
            Assert.Equal(3, a.Orders.Count());

        using (var b = CreateContext(TenantB))
            Assert.Equal(2, b.Orders.Count());

        using (var aAgain = CreateContext(TenantA))
            Assert.Equal(3, aAgain.Orders.Count());
    }

    [Fact]
    public void IgnoreQueryFilters_SeesEveryTenant()
    {
        // The deliberate escape hatch, e.g. for an admin report or the seeder.
        // Shown here so it's clear the filter, not the data, hides other rows.
        using var db = CreateContext(TenantA);

        Assert.Equal(5, db.Orders.IgnoreQueryFilters().Count());
    }

    // ── Helpers ───────────────────────────────────────────────────────────

    private PulseBoardDbContext CreateContext(Guid? tenantId)
    {
        var options = new DbContextOptionsBuilder<PulseBoardDbContext>()
            .UseSqlite(_connection)
            .Options;

        return new PulseBoardDbContext(options, new FixedTenantProvider(tenantId));
    }

    private static Order NewOrder(Guid tenantId, int regionId, decimal amount, DateTime createdAt) => new()
    {
        TenantId = tenantId,
        RegionId = regionId,
        Amount = amount,
        Status = OrderStatus.Paid,
        CreatedAt = createdAt,
    };

    /// <summary>Stands in for HeaderTenantProvider: the tenant is whatever the test says.</summary>
    private sealed class FixedTenantProvider(Guid? tenantId) : ITenantProvider
    {
        public Guid? TenantId => tenantId;
    }
}
