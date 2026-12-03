using Microsoft.AspNetCore.SignalR;
using PulseBoard.Api.Dtos;

namespace PulseBoard.Api.Hubs;

/// <summary>
/// The events the server can send to a browser. A strongly typed hub turns
/// Clients.Group(...).OrderCreated(...) into a compile-checked call instead of
/// SendAsync("OrderCreated", ...) with a string that could be misspelt.
/// </summary>
public interface IDashboardClient
{
    // Sent as "OrderCreated". The JS client ignores case, so it listens for "orderCreated".
    Task OrderCreated(OrderCreatedEvent order);
}

/// <summary>
/// Live dashboard updates at /hubs/dashboard.
///
/// Every connection joins exactly one group, "tenant-{tenantId}", and the
/// simulator sends each new order only to its tenant's group. That is the
/// whole of the tenant isolation for live updates.
///
/// The tenant comes from the query string (?tenantId=...), not the X-Tenant-Id
/// header: a browser cannot add custom headers to a WebSocket. Like the header,
/// it is trusted as sent until real login exists; then this reads a JWT claim
/// and the hub gets [Authorize].
/// </summary>
public sealed class DashboardHub : Hub<IDashboardClient>
{
    public const string QueryKey = "tenantId";

    /// <summary>The one place the group name is built, shared with the simulator.</summary>
    public static string GroupFor(Guid tenantId) => $"tenant-{tenantId}";

    public override async Task OnConnectedAsync()
    {
        // Missing → "", sent twice → "a,b": both fail TryParse, the same safe
        // default as HeaderTenantProvider. No tenant means no connection at all.
        var raw = Context.GetHttpContext()?.Request.Query[QueryKey].ToString();
        if (!Guid.TryParse(raw, out var tenantId))
        {
            Context.Abort();
            return;
        }

        // No matching RemoveFromGroupAsync is needed: SignalR drops a connection
        // from its groups when it disconnects. After an automatic reconnect the
        // client connects again with the same URL, so this runs again and
        // rejoins the group by itself.
        await Groups.AddToGroupAsync(Context.ConnectionId, GroupFor(tenantId));
        await base.OnConnectedAsync();
    }
}
