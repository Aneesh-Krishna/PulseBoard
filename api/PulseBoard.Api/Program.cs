using Microsoft.EntityFrameworkCore;
using PulseBoard.Api.Hubs;
using PulseBoard.Api.Simulation;
using PulseBoard.Api.Tenancy;
using PulseBoard.Data;
using PulseBoard.Data.Seeding;
using PulseBoard.Data.Tenancy;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);
const string WebClientCors = "WebClient";


// ── Services ──────────────────────────────────────────────────────────────

builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(
        new JsonStringEnumConverter(allowIntegerValues: false)));   // rejects "status": 99
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

// Tenancy: lets HeaderTenantProvider read the current request's headers.
builder.Services.AddHttpContextAccessor();

// Scoped = one per HTTP request, the same lifetime as the DbContext.
// dotnet ef also needs this registration: the DbContext constructor asks for it.
builder.Services.AddScoped<ITenantProvider, HeaderTenantProvider>();

// SignalR has its own JSON settings: AddJsonOptions above does NOT apply to it.
// Without this converter, "status" would reach the browser as 0 instead of "Pending".
// (camelCase property names are already SignalR's default.)
builder.Services.AddSignalR()
    .AddJsonProtocol(o => o.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddCors(o => o.AddPolicy(WebClientCors, p => p
    .WithOrigins("http://localhost:5173")                                // no trailing slash
    // The last two are sent by the SignalR client on POST /hubs/dashboard/negotiate.
    .WithHeaders(HeaderTenantProvider.HeaderName, "Content-Type", "X-Requested-With", "X-SignalR-User-Agent")
    .WithMethods("GET", "PATCH", "POST")
    // The SignalR client sends negotiate with credentials (withCredentials defaults
    // to true), which the browser only accepts with this. It also needs the explicit
    // origin above: credentials are never allowed with "*". Cookie login will need it too.
    .AllowCredentials()));

// The order simulator. A setting, so it can be switched off while working on something else.
if (builder.Configuration.GetValue("Simulator:Enabled", true))
{
    builder.Services.AddHostedService<OrderSimulator>();
}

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
else
{
    // Not in Development: the React dev server calls http://localhost:5188, and
    // a browser fails a CORS preflight that gets redirected to https.
    app.UseHttpsRedirection();
}

app.UseCors(WebClientCors);

app.UseAuthorization();

app.MapControllers();

// Live updates. The WebSocket itself isn't subject to CORS; the negotiate POST before it is.
app.MapHub<DashboardHub>("/hubs/dashboard");

app.Run();