using Microsoft.AspNetCore.Http;
using PulseBoard.Data.Tenancy;
using System;

namespace PulseBoard.Api.Tenancy;

/// <summary>
/// Reads the current tenant from the "X-Tenant-Id" request header.
///
/// Returns null when:
///   - there is no HttpContext (dotnet ef at design time, background work),
///   - the header is missing, or
///   - the header is not a valid GUID (or was sent more than once).
/// Null makes the tenant query filter match no rows: the safe default.
/// </summary>
public sealed class HeaderTenantProvider(IHttpContextAccessor accessor) : ITenantProvider
{
    /// <summary>Shared header name for the .http file, CORS and the React client.</summary>
    public const string HeaderName = "X-Tenant-Id";

    // A getter that runs on every read (=>), not a value stored once in the
    // constructor, so it always reflects the current request.
    public Guid? TenantId
    {
        get
        {
            // "?." because HttpContext is null when dotnet ef runs.
            // StringValues converts to string: missing → null, sent twice → "a,b".
            string? raw = accessor.HttpContext?.Request.Headers[HeaderName];

            return Guid.TryParse(raw, out var id) ? id : null;
        }
    }
}