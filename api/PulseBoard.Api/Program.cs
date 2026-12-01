using Microsoft.EntityFrameworkCore;
using PulseBoard.Api.Tenancy;
using PulseBoard.Data;
using PulseBoard.Data.Seeding;
using PulseBoard.Data.Tenancy;

var builder = WebApplication.CreateBuilder(args);

// ── Services ──────────────────────────────────────────────────────────────

builder.Services.AddControllers();
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

// Tenancy: lets HeaderTenantProvider read the current request's headers.
builder.Services.AddHttpContextAccessor();

// Scoped = one per HTTP request, the same lifetime as the DbContext.
// dotnet ef also needs this registration: the DbContext constructor asks for it.
builder.Services.AddScoped<ITenantProvider, HeaderTenantProvider>();

// Stop early with a clear message instead of a vague SQL error later.
// appsettings.json has "PulseBoardConnectionString": "", so check for empty, not only null.
var connectionString = builder.Configuration.GetConnectionString("PulseBoardConnectionString");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "Connection string 'PulseBoardConnectionString' is missing. Copy appsettings.Development.example.json " +
        "to appsettings.Development.json and fill it in.");
}

// Database: SQL Server, plus demo data seeding.
//   UseSeeding      → runs on "dotnet ef database update" (sync)
//   UseAsyncSeeding → runs on Database.MigrateAsync() / EnsureCreatedAsync() (async)
// The "_" is a bool meaning "EF just created or migrated the database". It isn't needed:
// DbSeeder's own check on Tenants already stops it from seeding twice.
builder.Services.AddDbContext<PulseBoardDbContext>(o => o
    .UseSqlServer(connectionString)
    .UseSeeding((ctx, _) => DbSeeder.Seed(ctx))
    .UseAsyncSeeding((ctx, _, ct) => DbSeeder.SeedAsync(ctx, ct)));

var app = builder.Build();

// ── HTTP pipeline ─────────────────────────────────────────────────────────

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

app.UseAuthorization();

app.MapControllers();

app.Run();