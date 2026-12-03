using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PulseBoard.Api.Dtos;
using PulseBoard.Data;

namespace PulseBoard.Api.Controllers;

/// <summary>
/// The list behind the region dropdown.
///
/// No [RequireTenant] here: regions are shared lookup data (see the Region
/// mapping in PulseBoardDbContext), so there's no TenantId and no query filter.
/// The call works with or without an X-Tenant-Id header.
/// </summary>
[ApiController]
[Route("api/regions")]
public class RegionsController(PulseBoardDbContext db) : ControllerBase
{
    // GET api/regions
    [HttpGet]
    public async Task<ActionResult<List<RegionDto>>> GetRegions(CancellationToken ct) =>
        // AsNoTracking: read-only, so EF doesn't need to watch for changes.
        // Select: SQL reads only Id and Name, not Latitude/Longitude.
        // OrderBy comes before Select (the same rule as in DashboardController).
        await db.Regions.AsNoTracking()
            .OrderBy(r => r.Name)
            .Select(r => new RegionDto(r.Id, r.Name))
            .ToListAsync(ct);
}