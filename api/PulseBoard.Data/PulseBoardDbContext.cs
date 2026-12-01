using Microsoft.EntityFrameworkCore;
using PulseBoard.Data.Entities;
using PulseBoard.Data.Tenancy;

namespace PulseBoard.Data;

public class PulseBoardDbContext : DbContext
{
    private readonly ITenantProvider _tenantProvider;

    public PulseBoardDbContext(DbContextOptions<PulseBoardDbContext> options, ITenantProvider tenantProvider)
        : base(options)
    {
        _tenantProvider = tenantProvider;
    }

    // Each DbSet is a table; the property name becomes the table name.
    // "=> Set<T>()" avoids the nullable warning that "{ get; set; }" would give.

    public DbSet<Tenant> Tenants => Set<Tenant>();
    public DbSet<Region> Regions => Set<Region>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<DailySummary> DailySummaries => Set<DailySummary>();

    // ── Tenant used by the query filters ──────────────────────────────────

    // IMPORTANT: the filters below must read THIS property, not a local variable.
    // OnModelCreating runs once and its result is cached for the whole app.
    // Because this is a member of the context, EF turns it into a SQL parameter
    // and reads it again from the current context instance on every query.
    // A local variable would freeze the first request's tenant into the model.
    // Null (no tenant) makes "TenantId = NULL", which matches no rows: safe default.
    private Guid? CurrentTenantId => _tenantProvider.TenantId;

    // ── Mapping rules ─────────────────────────────────────────────────────

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // ---------- Tenant ----------
        // Not tenant-owned, so no query filter. The seeder's
        // "already seeded?" check relies on this table being unfiltered.
        modelBuilder.Entity<Tenant>(e =>
        {
            // Without a max length, strings become nvarchar(max):
            // slower, and they can't be part of an index.
            e.Property(t => t.Name).HasMaxLength(100);
            e.Property(t => t.DefaultLocale).HasMaxLength(10); // "en-IN", "kn-IN"
        });

        // ---------- Region ----------
        // Shared lookup data (five cities), so no TenantId and no filter.
        modelBuilder.Entity<Region>(e =>
        {
            e.Property(r => r.Name).HasMaxLength(100);
            // Latitude/Longitude are double → SQL float. Fine for map coordinates.
        });

        // ---------- Order ----------
        modelBuilder.Entity<Order>(e =>
        {
            // Matches the main query: WHERE TenantId = @t AND CreatedAt BETWEEN @from AND @to.
            // Equality column first (seek straight to one tenant),
            // range column second (read one contiguous date range).
            e.HasIndex(o => new { o.TenantId, o.CreatedAt });

            // Money: exact decimals, 16 digits before the point and 2 after.
            // Without this, EF warns and picks a default that could truncate.
            e.Property(o => o.Amount).HasPrecision(18, 2);

            // Store the enum as text ("Paid") instead of a number (1),
            // so the table is readable when you query it by hand.
            e.Property(o => o.Status)
                .HasConversion<string>()
                .HasMaxLength(20);

            // Convention would find this relationship anyway; we write it out
            // only to change the delete behaviour. The default is cascade, so deleting a
            // region would delete all its orders. Restrict blocks the delete instead.
            e.HasOne(o => o.Region)
                .WithMany()
                .HasForeignKey(o => o.RegionId)
                .OnDelete(DeleteBehavior.Restrict);

            // Order → Tenant is found by convention (Tenant + TenantId).

            // The multi-tenancy rule: EF adds this WHERE to every query on Orders.
            e.HasQueryFilter(o => o.TenantId == CurrentTenantId);
        });

        // ---------- DailySummary ----------
        modelBuilder.Entity<DailySummary>(e =>
        {
            // There's no Id property, so EF needs to be told what the key is.
            // One row per tenant + day + region. TenantId comes first because
            // the PK is the clustered index: rows are stored in tenant → date
            // order, so "this tenant's last 30 days" reads one contiguous block.

            e.HasKey(d => new { d.TenantId, d.Date, d.RegionId });

            e.Property(d => d.Revenue).HasPrecision(18, 2);

            // DailySummary has no Tenant navigation, so convention would create
            // no foreign key. This adds one, so the database rejects
            // summaries for a tenant that doesn't exist.
            e.HasOne<Tenant>()
                .WithMany()
                .HasForeignKey(d => d.TenantId);

            //Same idea as an order: deleting a region should not wipe its history
            e.HasOne(d => d.Region)
                .WithMany()
                .HasForeignKey(d => d.RegionId)
                .OnDelete(DeleteBehavior.Restrict);

            // Same tenant rule as on Orders.
            e.HasQueryFilter(d => d.TenantId == CurrentTenantId);
        });
    }
}