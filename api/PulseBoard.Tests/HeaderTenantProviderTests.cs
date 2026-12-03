using Microsoft.AspNetCore.Http;
using PulseBoard.Api.Tenancy;

namespace PulseBoard.Tests;

/// <summary>
/// The other half of tenant isolation: turning the X-Tenant-Id header into a
/// tenant id. Anything doubtful must come out as null (which sees no rows).
/// </summary>
public class HeaderTenantProviderTests
{
    [Fact]
    public void ValidGuid_IsReturned()
    {
        var id = Guid.NewGuid();
        var provider = ProviderWithHeader(id.ToString());

        Assert.Equal(id, provider.TenantId);
    }

    [Fact]
    public void MissingHeader_IsNull()
    {
        var provider = ProviderWithHeader(value: null);

        Assert.Null(provider.TenantId);
    }

    [Theory]
    [InlineData("")]
    [InlineData("acme")]
    [InlineData("11111111-1111-1111-1111")] // too short
    public void InvalidValue_IsNull(string value)
    {
        var provider = ProviderWithHeader(value);

        Assert.Null(provider.TenantId);
    }

    [Fact]
    public void HeaderSentTwice_IsNull()
    {
        // Two values arrive as "a,b", which isn't a GUID. Refusing to choose
        // between two tenants is the safe answer.
        var context = new DefaultHttpContext();
        context.Request.Headers[HeaderTenantProvider.HeaderName] =
            new[] { Guid.NewGuid().ToString(), Guid.NewGuid().ToString() };

        var provider = new HeaderTenantProvider(new HttpContextAccessor { HttpContext = context });

        Assert.Null(provider.TenantId);
    }

    [Fact]
    public void NoHttpContext_IsNull()
    {
        // What dotnet ef and background work see: there is no request at all.
        var provider = new HeaderTenantProvider(new HttpContextAccessor { HttpContext = null });

        Assert.Null(provider.TenantId);
    }

    private static HeaderTenantProvider ProviderWithHeader(string? value)
    {
        var context = new DefaultHttpContext();
        if (value is not null)
            context.Request.Headers[HeaderTenantProvider.HeaderName] = value;

        return new HeaderTenantProvider(new HttpContextAccessor { HttpContext = context });
    }
}
