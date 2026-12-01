namespace PulseBoard.Data.Entities;

public class Tenant {
    public Guid Id { get; set; }
    public string Name { get; set; } = "";
    public string DefaultLocale { get; set; } = "en-US";
}