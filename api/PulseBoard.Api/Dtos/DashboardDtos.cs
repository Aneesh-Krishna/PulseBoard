using PulseBoard.Data.Entities;

namespace PulseBoard.Api.Dtos;

public record KpiDto(decimal TotalRevenue, int OrderCount, decimal AverageOrderValue, int PendingOrders);
public record DailySalesDto(DateOnly Date, decimal Revenue, int OrderCount);
public record RegionSalesDto(int RegionId, string RegionName, decimal Revenue, int OrderCount);

public record OrderDto(int Id, DateTime CreatedAt, string RegionName, decimal Amount, OrderStatus Status);
public record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalCount);

// Nullable on purpose: with a plain enum, a body of {} would quietly become "Pending" (value 0).
public record UpdateOrderStatusRequest(OrderStatus? Status);

// Shared lookup data for the region dropdown: GET api/regions.
public record RegionDto(int Id, string Name);

// Pushed over SignalR ("orderCreated") when the simulator saves a new order.
// OrderDto's fields, so the client can put it straight into the orders table,
// plus RegionId, so the client can check it against the KPI region filter.
public record OrderCreatedEvent(
    int Id, int RegionId, string RegionName, decimal Amount, OrderStatus Status, DateTime CreatedAt);