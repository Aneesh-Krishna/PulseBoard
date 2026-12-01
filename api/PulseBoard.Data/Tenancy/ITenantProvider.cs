namespace PulseBoard.Data.Tenancy;

/// <summary>
/// Supplies the tenant for the current unit of work (usually one HTTP request).
/// </summary>
public interface ITenantProvider
{
    /// <summary>
    /// The current tenant's id, or null if there isn't one.
    /// It's null at design time (dotnet ef) and when a request has no tenant header.
    /// A null value makes the tenant query filter match no rows.
    /// </summary>
    Guid? TenantId { get; }
}