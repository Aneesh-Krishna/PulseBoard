namespace PulseBoard.Data.Entities;

public class DailySummary
{
    public Guid TenantId { get; set; }
    public DateOnly Date { get; set; }
    public int RegionId { get; set; }

    public Region Region { get; set; } = null!;

    public int OrderCount { get; set; }
    public decimal Revenue { get; set; }
}