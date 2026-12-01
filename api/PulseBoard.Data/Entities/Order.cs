namespace PulseBoard.Data.Entities;

public class Order {
    public int Id { get; set; }
    
    public Guid TenantId { get; set; }
    public Tenant Tenant { get; set; } = null!;

    public int RegionId { get; set; }
    public Region Region { get; set; } = null!;

    public decimal Amount { get; set; }
    public OrderStatus Status { get; set; }
    public DateTime CreatedAt { get; set; } //Always UTC
}